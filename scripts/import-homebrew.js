import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { homebrewRecord } from '../src/homebrew.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const path=join(root,'data/homebrew-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(path,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Homebrew is within its weekly refresh window.'); process.exit(0);
}
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const old=registry.filter(p=>p.source==='homebrew'), groups=new Map(), seen=new Set(), hashes={};
for (const kind of ['formula','cask']) {
  const response=await fetch('https://formulae.brew.sh/api/'+kind+'.json',{signal:AbortSignal.timeout(180000)});
  if (!response.ok) throw Error('Homebrew HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  hashes[kind]=createHash('sha256').update(bytes).digest('hex');
  const items=JSON.parse(bytes);
  if (!Array.isArray(items) || items.length<5000) throw Error('Incomplete Homebrew '+kind);
  for (const item of items) {
    const row=homebrewRecord(item,kind);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    if (!groups.has(row.domain)) groups.set(row.domain,[]);
    groups.get(row.domain).push(row);
  }
}
if (seen.size<10000 || groups.size<10) throw Error('Incomplete Homebrew catalog');
const specs=[], domains={};
for (const [domain,rows] of groups) {
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const id='brew-'+domain,file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'homebrew',prefix:id+'-'});
  domains[domain]=rows.length;
}
await replaceSourcePacks('homebrew',specs);
for (const p of old) if (!specs.some(s=>s.file===p.file) && /^brew-[a-z0-9-]+\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:seen.size,domains,sha256:hashes,
  sources:['https://formulae.brew.sh/api/formula.json','https://formulae.brew.sh/api/cask.json'],
  scope:'Homebrew distribution entries, including proprietary casks. Package versions and identifiers only; no binaries.'},null,2)+'\n');
console.log('Indexed '+seen.size+' Homebrew packages across '+groups.size+' domains.');
