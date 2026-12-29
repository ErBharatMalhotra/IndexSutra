import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const registry=await read('data/pack-registry.json');
for(const [source,file] of [
 ['crossreflicensed','crossref-licensed-manifest.json'],
 ['openalexworks','openalex-works-manifest.json']
]){
 const manifest=await read('data/'+file),counts=new Map();
 for(const p of registry.filter(p=>p.source===source)){
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file))));
  counts.set(p.domain,(counts.get(p.domain)||0)+rows.length);
 }
 if(!counts.size)throw Error('Missing packs for '+source);
 manifest.indexed=[...counts.values()].reduce((a,b)=>a+b,0);
 for(const [domain,entry] of Object.entries(manifest.domains))
  entry.indexed=counts.get(domain)||0;
 await writeFile(join(root,'data',file),JSON.stringify(manifest,null,2)+'\n');
 console.log(source+': '+manifest.indexed);
}
