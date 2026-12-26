import { readFile, writeFile, stat, readdir, rm } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createGunzip, gunzipSync, gzipSync } from 'node:zlib';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { root, DOMAINS } from '../src/catalog.js';
import { subjectMap, dumpWork, RankedWorks } from '../src/openlibrary-dump.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const date=process.argv.find(a => a.startsWith('--date='))?.slice(7);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw Error('Supply --date=YYYY-MM-DD');
const limit=Number(process.argv.find(a => a.startsWith('--per-domain='))?.slice(13) || 10000);
if (!Number.isSafeInteger(limit) || limit<100 || limit>50000) throw Error('Invalid per-domain limit');
const file=join(root,'.cache','openlibrary-dumps','works-'+date+'.txt.gz');
const meta=JSON.parse(await readFile(file+'.json','utf8'));
if ((await stat(file)).size!==meta.length) throw Error('Incomplete dump');
const config=JSON.parse(await readFile(join(root,'data/openlibrary-subjects.json'),'utf8'));
const subjects=subjectMap(config);
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const oldPacks=registry.filter(p => p.source === 'openlibrarydump');
const existing=new Set(), priorDomains=new Map();
for (const pack of oldPacks) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file))));
  for (const row of rows) priorDomains.set(row.openLibraryDumpSource.work,pack.domain);
}
// Existing Open Library API entries retain their original IDs.
for (const f of await readdir(join(root,'data/indexes'))) {
  if (!/^openlibrary(?:-[a-z0-9-]+)?\.json(?:\.gz)?$/.test(f)) continue;
  const bytes=await readFile(join(root,'data/indexes',f));
  const rows=JSON.parse(f.endsWith('.gz') ? gunzipSync(bytes) : bytes);
  for (const row of rows) if (row.openLibrarySource?.work) existing.add(row.openLibrarySource.work.split('/').at(-1));
}
const groups=new Map(Object.keys(DOMAINS).map(d => [d,new RankedWorks(limit)]));
const input=createReadStream(file), unzip=createGunzip();
input.on('error',error => unzip.destroy(error));
input.pipe(unzip);
const lines=createInterface({input:unzip,crlfDelay:Infinity});
let scanned=0, eligible=0;
for await (const line of lines) {
  scanned++;
  if (scanned%5000000===0) console.log('Scanned '+scanned+' works; eligible '+eligible);
  const parts=line.split('\t',5);
  if (parts[0]!=='/type/work' || !parts[4]) continue;
  // Parse only records with subject and author fields.
  if (!parts[4].includes('"subjects"') || !parts[4].includes('"authors"')) continue;
  const work=JSON.parse(parts[4]);
  const row=dumpWork(work,subjects,date,priorDomains.get(work.key?.split('/').at(-1)));
  if (!row || existing.has(row.openLibraryDumpSource.work)) continue;
  eligible++;
  groups.get(row.domain).add(row);
}
if (scanned<1000000 || eligible<10000) throw Error('Unexpectedly small dump');
const specs=[], counts={};
for (const [domain,ranked] of groups) {
  const rows=ranked.rows();
  if (!rows.length) continue;
  const filename='olwork-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',filename),gzipSync(JSON.stringify(rows)));
  specs.push({id:'olwork-'+domain,file:filename,domain,source:'openlibrarydump',prefix:'olwork-'+domain+'-'});
  counts[domain]=rows.length;
}
await replaceSourcePacks('openlibrarydump',specs);
for (const pack of oldPacks) {
  if (!specs.some(p => p.file===pack.file) && /^olwork-[a-z0-9-]+\.json\.gz$/.test(pack.file))
    await rm(join(root,'data/indexes',pack.file),{force:true});
}
await writeFile(join(root,'data/openlibrary-dump-manifest.json'),JSON.stringify({
  checkedAt:new Date().toISOString(),dumpDate:date,source:meta.url,scanned,eligible,
  indexed:Object.values(counts).reduce((a,b) => a+b,0),perDomainLimit:limit,domains:counts,
  scope:'Works with matching subject and author IDs. Deterministic hash sample per domain; excludes existing Open Library API works. Bibliographic metadata only.'
},null,2)+'\n');
console.log('Indexed '+Object.values(counts).reduce((a,b) => a+b,0)+' works across '+specs.length+' domains.');
