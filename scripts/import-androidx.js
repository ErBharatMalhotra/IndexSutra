import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {GOOGLE_MAVEN,androidxArtifact} from '../src/androidx.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/androidx-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
async function get(path){
 for(let i=0;i<5;i++){
  try{const r=await fetch(GOOGLE_MAVEN+path,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('HTTP '+r.status);return await r.text();}
  catch(e){if(i===4)throw Error(path+': '+e.message);await new Promise(r=>setTimeout(r,2000*2**i));}
 }
}
const master=await get('master-index.xml');
const groups=[...master.matchAll(/<(androidx(?:\.[a-z][a-z0-9]*)+)\s*\/>/g)].map(m=>m[1]);
if(groups.length<100)throw Error('Incomplete Google Maven master index');
const packs=new Map(),ids=new Set();let next=0;
await Promise.all(Array.from({length:4},async()=>{
 while(next<groups.length){
  const group=groups[next++],xml=await get(group.replace(/\./g,'/')+'/group-index.xml');
  for(const m of xml.matchAll(/<([a-z0-9][a-z0-9.-]*)\s+versions="([^"]+)"\s*\/>/g)){
   const row=androidxArtifact(group,m[1],m[2].split(','));if(!row || ids.has(row.id))continue;
   ids.add(row.id);if(!packs.has(row.pack))packs.set(row.pack,[]);packs.get(row.pack).push(row);
  }
  await new Promise(r=>setTimeout(r,250));
 }
}));
if(ids.size<1000)throw Error('Incomplete AndroidX artifact index '+ids.size);
await mkdir(join(root,'data/indexes'),{recursive:true});
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='androidx'),specs=[];
for(const [id,rows] of packs){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'mobile',source:'androidx',prefix:id+'-'});
}
await replaceSourcePacks('androidx',specs);
for(const p of previous)if(!packs.has(p.id) && /^androidx-[a-f0-9]\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,groups:groups.length,
 scope:'AndroidX artifacts declared in Google Maven group indexes. Versions are repository declarations, not compatibility or license guarantees.'},null,2)+'\n');
console.log('Indexed '+ids.size+' AndroidX artifacts.');
