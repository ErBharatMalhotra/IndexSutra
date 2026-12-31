import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root,canonicalUrl} from '../src/catalog.js';
import {SMITHSONIAN_BASE,SMITHSONIAN_UNITS,smithsonianRecord} from '../src/smithsonian.js';
import {replaceSourcePacks} from '../src/pack-registry.js';

const path=join(root,'data/smithsonian-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
async function download(url) {
 for(let attempt=0;attempt<4;attempt++){
  try{const r=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('HTTP '+r.status+' '+url);return Buffer.from(await r.arrayBuffer());}
  catch(e){if(attempt===3)throw e;await new Promise(r=>setTimeout(r,2000*2**attempt));}
 }
}
// Eight consecutive hash shards are a reproducible sample, not the full collection.
const shards=['00','01','02','03','04','05','06','07'],groups=new Map(),urls=new Set(),ids=new Set(),checks=[];
let rejected=0,duplicates=0;
for(const [unit,info] of Object.entries(SMITHSONIAN_UNITS)){
 for(const shard of shards){
  const bytes=await download(SMITHSONIAN_BASE+unit+'/'+shard+'.txt');
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const rows=[];let lines=0;
  for(const line of bytes.toString('utf8').split('\n')){
   if(!line.trim())continue;lines++;
   const raw=JSON.parse(line),row=smithsonianRecord(raw,unit,shard);
   if(!row){rejected++;continue;}
   const url=canonicalUrl(row.url);
   if(urls.has(url) || ids.has(row.id)){duplicates++;continue;}
   urls.add(url);ids.add(row.id);rows.push(row);
  }
  if(!lines)throw Error('Empty Smithsonian shard '+unit+'/'+shard);
  if(rows.length)groups.set('smithsonian-'+unit+'-'+shard,{rows,domain:info[0]});
  checks.push({unit,shard,sha256,lines,indexed:rows.length});
 }
}
if(ids.size<20000)throw Error('Incomplete Smithsonian sample: '+ids.size);
await mkdir(join(root,'data/indexes'),{recursive:true});
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='smithsonian'),specs=[];
for(const [id,{rows,domain}] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain,source:'smithsonian',prefix:id+'-'});
}
await replaceSourcePacks('smithsonian',specs);
for(const p of previous)if(!groups.has(p.id) && /^smithsonian-[a-z]+-[a-f0-9]{2}\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,rejected,duplicates,shards:checks,
 scope:'CC0 metadata only from shards 00 through 07 of selected Smithsonian units. No media is copied. Not a complete collection inventory.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Smithsonian CC0 metadata records.');
