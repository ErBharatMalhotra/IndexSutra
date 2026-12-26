import { readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { apisGuruRecord } from '../src/apis-guru.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const url='https://api.apis.guru/v2/list.json', manifestPath=join(root,'data/apisguru-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('APIs.guru snapshot is within its weekly refresh window.'); process.exit(0);
}
const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
if (!response.ok) throw Error('APIs.guru HTTP '+response.status);
const bytes=Buffer.from(await response.arrayBuffer()), data=JSON.parse(bytes);
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const oldPacks=registry.filter(p => p.source==='apisguru'), domains=new Map();
for (const pack of oldPacks) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file))));
  for (const row of rows) domains.set(row.apisGuruSource.key,pack.domain);
}
const existing=new Set();
for (const dir of ['data/resources','data/indexes']) for (const file of await readdir(join(root,dir))) {
  if (file.startsWith('apisguru-') || !/\.json(?:\.gz)?$/.test(file)) continue;
  const raw=await readFile(join(root,dir,file));
  const parsed=JSON.parse(file.endsWith('.gz') ? gunzipSync(raw) : raw);
  for (const row of Array.isArray(parsed) ? parsed : [parsed])
    if (row.url?.startsWith('https://api.apis.guru/')) existing.add(row.url.replace(/\/+$/,''));
}
const groups=new Map(), seen=new Set();
for (const [key,item] of Object.entries(data)) {
  const row=apisGuruRecord(key,item,domains.get(key));
  if (!row || seen.has(row.url) || existing.has(row.url.replace(/\/+$/,''))) continue;
  seen.add(row.url);
  if (!groups.has(row.domain)) groups.set(row.domain,[]);
  groups.get(row.domain).push(row);
}
if (seen.size<1500 || groups.size<10) throw Error('Unexpectedly small APIs.guru snapshot');
const specs=[];
for (const [domain,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file='apisguru-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:'apisguru-'+domain,file,domain,source:'apisguru',prefix:'apisguru-'+domain+'-'});
}
await replaceSourcePacks('apisguru',specs);
for (const pack of oldPacks) {
  if (!specs.some(p => p.file===pack.file) && /^apisguru-[a-z0-9-]+\.json\.gz$/.test(pack.file))
    await rm(join(root,'data/indexes',pack.file),{force:true});
}
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),source:url,
  sha256:createHash('sha256').update(bytes).digest('hex'),reported:Object.keys(data).length,indexed:seen.size,
  scope:'One preferred OpenAPI specification per directory entry. API availability, pricing and specification accuracy are unverified.',
  domains:Object.fromEntries([...groups].map(([d,r]) => [d,r.length]))},null,2)+'\n');
console.log('Indexed '+seen.size+' API specifications across '+groups.size+' domains.');
