import {readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {viewDomains,cranTitles,cranPackages,cranName,cranRecord} from '../src/cran.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/cran-manifest.json'),read=async p=>JSON.parse(await readFile(p,'utf8'));
let previous={};try{previous=await read(path);}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('CRAN snapshot is within its weekly refresh window.');process.exit(0);
}
async function download(path){
 const url='https://cloud.r-project.org/'+path;
 for(let i=0;i<5;i++){
  let r;try{r=await fetch(url,{signal:AbortSignal.timeout(180000)});}catch(e){if(i===4)throw e;}
  if(r?.ok)return Buffer.from(await r.arrayBuffer());
  if(r && ![429,500,502,503,504].includes(r.status))throw Error('CRAN HTTP '+r.status);
  await new Promise(resolve=>setTimeout(resolve,Math.min(60000,5000*2**i)));
 }
 throw Error('CRAN retries exhausted');
}
const titles=cranTitles((await download('web/packages/available_packages_by_name.html')).toString());
const packages=cranPackages(gunzipSync(await download('src/contrib/PACKAGES.gz')).toString());
if(titles.size<20000 || packages.size<20000)throw Error('Incomplete CRAN snapshot');
const memberships=new Map();
for(const view of Object.keys(viewDomains)){
 const html=(await download('web/views/'+view+'.html')).toString();
 for(const m of html.matchAll(/href="[^"]*\/packages\/([A-Za-z0-9.]+)\/index\.html"/g)){
  if(!memberships.has(m[1]))memberships.set(m[1],new Set());
  memberships.get(m[1]).add(view);
 }
 await new Promise(resolve=>setTimeout(resolve,250));
}
const registry=await read(join(root,'data/pack-registry.json')),old=registry.filter(p=>p.source==='cran');
const oldFiles=new Set(old.map(p=>p.file)),prior=new Map(),existing=new Set();
for(const p of old)for(const r of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))))
 prior.set(r.cranSource.name,r.domain);
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const bytes=await readFile(join(root,dir,file)),parsed=JSON.parse(file.endsWith('.gz')?gunzipSync(bytes):bytes);
 for(const row of Array.isArray(parsed)?parsed:[parsed]){const name=cranName(row.url);if(name)existing.add(name);}
}
const groups=new Map(),ids=new Set();
for(const [name,fields] of packages){
 if(existing.has(name.toLowerCase()))continue;
 const row=cranRecord(name,titles.get(name),fields,[...(memberships.get(name)||[])],prior.get(name));
 if(!row || ids.has(row.id))continue;
 ids.add(row.id);if(!groups.has(row.domain))groups.set(row.domain,[]);groups.get(row.domain).push(row);
}
if(ids.size<18000 || groups.size<10)throw Error('Incomplete classified CRAN catalog');
const specs=[];
for(const [domain,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));
 const id='cran-'+domain,file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain,source:'cran',prefix:id+'-'});
}
await replaceSourcePacks('cran',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^cran-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,reported:packages.size,
 domains:Object.fromEntries([...groups].map(([d,r])=>[d,r.length])),
 source:'https://cran.r-project.org/src/contrib/PACKAGES.gz',
 scope:'Current CRAN packages with titles and declared package licenses. Primary domains follow referenced CRAN Task Views; unmatched packages are classified as science.'},null,2)+'\n');
console.log('Indexed '+ids.size+' CRAN packages across '+groups.size+' domains.');
