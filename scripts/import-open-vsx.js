import {readFile,writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {OPEN_VSX_SEARCH,openVsxExtension} from '../src/open-vsx.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/open-vsx-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(offset,sort){
 const url=new URL(OPEN_VSX_SEARCH);url.search=new URLSearchParams({size:'1000',offset:String(offset),sortBy:sort,sortOrder:'desc'});
 for(let i=0;i<5;i++){
  try{const r=await fetch(url,{signal:AbortSignal.timeout(90000)});if(r.ok)return await r.json();
   if(r.status!==429 && r.status<500)throw Error('Open VSX HTTP '+r.status);
  }catch(e){if(i===4)throw e;}
  await sleep(3000*2**i);
 }
 throw Error('Open VSX unavailable');
}
const groups=new Map(),seen=new Map();let total=0;
// Search rejects offsets at 10,000. Sample independent ranked windows instead.
for(const sort of ['downloadCount','timestamp','rating'])for(let offset=0;offset<9000;offset+=1000){
 const page=await request(offset,sort);
 if(!Array.isArray(page.extensions) || !Number.isInteger(page.totalSize) || !page.extensions.length)
   throw Error('Open VSX pagination changed at '+sort+' '+offset);
 total=Math.max(total,page.totalSize);
 for(const item of page.extensions){
  const key=String(item.namespace).toLowerCase()+'.'+String(item.name).toLowerCase();
  if(seen.has(key))continue;seen.set(key,true);
  const row=openVsxExtension(item);if(!row)continue;
  if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
 }
 await sleep(500);
}
if(total<10000 || seen.size<9000)throw Error('Incomplete Open VSX ranked windows');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='openvsx'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'development',source:'openvsx',prefix:id+'-'});
}
await replaceSourcePacks('openvsx',specs);
for(const p of previous)if(!groups.has(p.id) && /^open-vsx-[a-f0-9]\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),source:OPEN_VSX_SEARCH,reported:total,
 indexed:[...groups.values()].reduce((n,g)=>n+g.length,0),scope:'Union of the first 9,000 search results sorted by downloads, timestamp and rating. Non-deprecated only; not a complete registry mirror. Namespace verification does not certify extension safety.'},null,2)+'\n');
