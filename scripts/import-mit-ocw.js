import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root,canonicalUrl} from '../src/catalog.js';
import {MIT_OCW_API,mitCourse} from '../src/mit-ocw.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/mit-ocw-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
async function page(offset){
 const url=new URL(MIT_OCW_API);url.searchParams.set('limit','100');url.searchParams.set('offset',String(offset));
 for(let i=0;i<4;i++){
  try{const r=await fetch(url,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}
  catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,2000*2**i));}
 }
}
const first=await page(0),groups=new Map(),ids=new Set(),urls=new Set();
// Prefer existing catalog entries, including curated links, over duplicate listings.
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const host=Buffer.from('ocw.mit.edu');
async function reserve(file,compressed=false){
 let bytes=await readFile(file);if(compressed)bytes=gunzipSync(bytes);
 if(!bytes.includes(host))return;
 const rows=JSON.parse(bytes.toString('utf8'));
 for(const row of Array.isArray(rows)?rows:[rows]){
  try{if(new URL(row.url).hostname==='ocw.mit.edu')urls.add(canonicalUrl(row.url));}catch{}
 }
}
for(const p of registry)if(p.source!=='mitocw')await reserve(join(root,'data/indexes',p.file),true);
await reserve(join(root,'data/indexes/curated-resources.json'));
if(!Number.isSafeInteger(first.count) || first.count>100000)throw Error('Invalid MIT catalog count');
function collect(data){
 if(!Array.isArray(data.results))throw Error('Invalid MIT course page');
 for(const item of data.results){
  const row=mitCourse(item);if(!row || ids.has(item.id) || urls.has(canonicalUrl(row.url)))continue;
  ids.add(item.id);urls.add(canonicalUrl(row.url));
  if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
 }
}
collect(first);
for(let offset=100;offset<first.count;offset+=100)collect(await page(offset));
if(ids.size<first.count*0.80)throw Error('Incomplete MIT OCW catalog '+ids.size+'/'+first.count);
await mkdir(join(root,'data/indexes'),{recursive:true});
const previous=registry.filter(p=>p.source==='mitocw'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:rows[0].domain,source:'mitocw',prefix:id+'-'});
}
await replaceSourcePacks('mitocw',specs);
for(const p of previous)if(!groups.has(p.id) && /^mit-ocw-[a-z]+\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,reported:first.count,source:MIT_OCW_API,
 scope:'Published MIT OpenCourseWare courses from MIT Learn. Check course pages for individual rights and materials.'},null,2)+'\n');
console.log('Indexed '+ids.size+' MIT OCW courses.');
