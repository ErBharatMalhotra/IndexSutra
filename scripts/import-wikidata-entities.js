import {readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {entityClasses,wikidataEntity} from '../src/wikidata-entities.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/wikidata-entities-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<30*86400000){
 console.log('Wikidata entities are within their monthly refresh window.');process.exit(0);
}
execFileSync(process.execPath,['scripts/fetch-wikidata-entities.js'],{cwd:root,stdio:'inherit'});
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='wikidataentities');
const oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const b=await readFile(join(root,dir,file)),rows=JSON.parse(file.endsWith('.gz')?gunzipSync(b):b);
 for(const r of Array.isArray(rows)?rows:[rows]){
  const id=r.wikidataSource?.item || r.url?.match(/^https:\/\/www\.wikidata\.org\/wiki\/(Q[0-9]+)\/?$/)?.[1];
  if(id)existing.add(id);
 }
}
const groups=new Map(),ids=new Set(),counts={},domains={};let indexed=0;
for(const [classId] of entityClasses){
 const snapshot=await read('.cache/wikidata-entities/'+classId+'.json');counts[classId]=0;
 for(const [id,label] of snapshot.rows){
  if(existing.has(id) || ids.has(id))continue;
  const row=wikidataEntity(id,classId,label);if(!row)continue;
  ids.add(id);if(!groups.has(row.pack))groups.set(row.pack,[]);
  groups.get(row.pack).push(row);counts[classId]++;indexed++;domains[row.domain]=(domains[row.domain]||0)+1;
 }
}
if(indexed<10000 || Object.keys(domains).length<15)throw Error('Incomplete Wikidata entity catalog');
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:rows[0].domain,source:'wikidataentities',prefix:id+'-'});
}
await replaceSourcePacks('wikidataentities',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^wdentity-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
const snapshots=await read('.cache/wikidata-entities/manifest.json');
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed,domains,counts,snapshots,
 scope:'English labels for items directly declaring the selected P31 classes. One listing per item; existing Wikidata website entries are excluded. No subclass inference.'},null,2)+'\n');
console.log('Indexed '+indexed+' Wikidata entities in '+specs.length+' packs.');

