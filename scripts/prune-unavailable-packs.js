import {readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root,catalogEnricher} from '../src/catalog.js';

// Keep packed and ordinary catalog visibility consistent before validation.
const registryPath=join(root,'data/pack-registry.json');
const registry=JSON.parse(await readFile(registryPath,'utf8'));
const enrich=await catalogEnricher(), retained=[];
let removed=0;
for(const spec of registry){
 if(!/^[a-z0-9-]+\.json\.gz$/.test(spec.file))throw Error('Invalid pack filename');
 const path=join(root,'data/indexes',spec.file);
 const rows=JSON.parse(gunzipSync(await readFile(path)));
 // Enrichment mutates rows, so use a copy to keep derived evidence out of source packs.
 const available=rows.filter(row=>Boolean(enrich({...row})));
 removed+=rows.length-available.length;
 if(!available.length){await rm(path);continue;}
 if(available.length!==rows.length)await writeFile(path,gzipSync(JSON.stringify(available)));
 retained.push(spec);
}
if(removed)await writeFile(registryPath,JSON.stringify(retained,null,2)+'\n');
console.log('Removed '+removed+' confirmed unavailable packed listings.');
