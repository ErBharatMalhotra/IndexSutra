import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {npmTopics,npmPackage,refreshNpmPackage} from '../src/npm-packages.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/npm-packages-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000)process.exit(0);
const registry=await read('data/pack-registry.json'),own=new Set(registry.filter(p=>p.source==='npmpackages').map(p=>p.file));
const rows=new Map(),occupied=new Set();
for(const f of own)for(const r of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',f)))))rows.set(r.name,r);
function collect(text){
 if(!text.includes('npmjs.com/package/'))return;
 for(const r of [JSON.parse(text)].flat()){
  const name=r.url?.match(/^https:\/\/www\.npmjs\.com\/package\/((?:@[^/]+\/)?[^/]+)\/?$/)?.[1];
  if(name)occupied.add(name.toLowerCase());
 }
}
for(const f of await readdir(join(root,'data/resources')))if(f.endsWith('.json'))collect(await readFile(join(root,'data/resources',f),'utf8'));
for(const f of await readdir(join(root,'data/indexes'))){
 if(own.has(f)||!/\.json(?:\.gz)?$/.test(f))continue;
 const b=await readFile(join(root,'data/indexes',f));collect((f.endsWith('.gz')?gunzipSync(b):b).toString('utf8'));
}
for(const [domain,keywords] of Object.entries(npmTopics))for(const keyword of keywords){
 const u=new URL('https://registry.npmjs.org/-/v1/search');
 u.search=new URLSearchParams({text:'keywords:'+keyword,size:'250'});
 let res;
 for(let n=0;n<5;n++){
  res=await fetch(u,{signal:AbortSignal.timeout(60000)});
  if(res.status!==429 && res.status<500)break;
  await new Promise(r=>setTimeout(r,3000*(n+1)));
 }
 if(!res.ok)throw Error('npm search HTTP '+res.status);
 const body=await res.json();if(!Array.isArray(body.objects))throw Error('Invalid npm response');
 for(const item of body.objects){
  const r=npmPackage(item,domain,keyword);
  if(!r || occupied.has(r.name.toLowerCase()))continue;
  if(rows.has(r.name))rows.set(r.name,refreshNpmPackage(rows.get(r.name),r));
  else rows.set(r.name,r);
 }
 await new Promise(r=>setTimeout(r,800));
}
if(rows.size<1000)throw Error('Incomplete npm package snapshot '+rows.size);
const groups=new Map();for(const r of rows.values()){
 if(!groups.has(r.pack))groups.set(r.pack,[]);groups.get(r.pack).push(r);
}
const specs=[];
for(const [id,items] of groups){
 items.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain:items[0].domain,source:'npmpackages',prefix:id+'-'});
}
await replaceSourcePacks('npmpackages',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.size,
 scope:'Up to 250 npm search results per keyword. Only exact declared keyword matches; accumulated packages. Package licenses vary.'},null,2)+'\n');
console.log('Indexed '+rows.size+' npm packages.');
