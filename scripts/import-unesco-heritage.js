import {readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {heritageId,heritageRecord} from '../src/unesco-heritage.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/unesco-heritage-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('UNESCO snapshot is within its weekly refresh window.');process.exit(0);
}
const base='https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001';
async function request(url){
 for(let attempt=0;attempt<5;attempt++){
  let r;try{r=await fetch(url,{signal:AbortSignal.timeout(90000)});}catch(e){if(attempt===4)throw e;}
  if(r?.ok)return r.json();
  if(r && ![429,500,502,503,504].includes(r.status))throw Error('UNESCO HTTP '+r.status);
  await new Promise(resolve=>setTimeout(resolve,Math.min(60000,Math.max(Number(r?.headers.get('retry-after'))*1000||0,3000*2**attempt))));
 }
 throw Error('UNESCO retries exhausted');
}
const meta=await request(base);
if(meta.metas?.default?.license!=='CC BY-SA 4.0')throw Error('UNESCO license changed; review before importing');
const url=base+'/exports/json?select=name_en,id_no,category,states_names,region,date_inscribed,iso_codes,criteria_txt,geo_point_2d';
const items=await request(url);
if(!Array.isArray(items) || items.length<1200)throw Error('Incomplete UNESCO export');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const old=registry.filter(p=>p.source==='unescoheritage'),oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const bytes=await readFile(join(root,dir,file)),parsed=JSON.parse(file.endsWith('.gz')?gunzipSync(bytes):bytes);
 for(const row of Array.isArray(parsed)?parsed:[parsed]){const id=heritageId(row.url);if(id)existing.add(id);}
}
const groups=new Map(),ids=new Set();
for(const item of items){
 const row=heritageRecord(item);if(!row || ids.has(row.unescoHeritageSource.id) || existing.has(row.unescoHeritageSource.id))continue;
 ids.add(row.unescoHeritageSource.id);if(!groups.has(row.domain))groups.set(row.domain,[]);groups.get(row.domain).push(row);
}
if(ids.size<1000 || groups.size<3)throw Error('Incomplete UNESCO coverage');
const specs=[];
for(const [domain,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));
 const id='unesco-heritage-'+domain,file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain,source:'unescoheritage',prefix:'unesco-heritage-'});
}
await replaceSourcePacks('unescoheritage',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^unesco-heritage-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,reported:items.length,
 domains:Object.fromEntries([...groups].map(([d,r])=>[d,r.length])),source:base,license:'CC BY-SA 4.0',
 scope:'UNESCO World Heritage List, English site names and factual metadata. Adapted and attributed to UNESCO; images and descriptions excluded.'},null,2)+'\n');
console.log('Indexed '+ids.size+' UNESCO heritage sites.');
