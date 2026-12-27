import {readFile,writeFile,mkdir,readdir,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {eiaSeries,eiaSeriesId} from '../src/eia.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/eia-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('EIA snapshot is within its weekly refresh window.');process.exit(0);
}
execFileSync(process.execPath,['scripts/fetch-eia.js'],{cwd:root,stdio:'inherit'});
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='eia');
const oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const bytes=await readFile(join(root,dir,file)),parsed=JSON.parse(file.endsWith('.gz')?gunzipSync(bytes):bytes);
 for(const row of Array.isArray(parsed)?parsed:[parsed]){const id=eiaSeriesId(row.url);if(id)existing.add(id);}
}
const temp=join(root,'.cache/eia/shards');await mkdir(temp,{recursive:true});
const streams=new Map(),counts={},ids=new Set();let indexed=0;
for await(const line of createInterface({input:createReadStream(join(root,'.cache/eia/series.jsonl')),crlfDelay:Infinity})){
 const item=JSON.parse(line),row=eiaSeries(item,item.dataset);
 if(!row || existing.has(row.eiaSource.id) || ids.has(row.eiaSource.id))continue;
 ids.add(row.eiaSource.id);
 const pack=row.pack;
 if(!streams.has(pack)){streams.set(pack,createWriteStream(join(temp,pack+'.jsonl'),{flags:'w'}));counts[pack]=0;}
 const stream=streams.get(pack);
 if(!stream.write(JSON.stringify(row)+'\n'))await once(stream,'drain');
 counts[pack]++;indexed++;
}
await Promise.all([...streams.values()].map(async s=>{s.end();await once(s,'finish');}));
if(indexed<500000 || Object.keys(counts).length<100)throw Error('Incomplete EIA catalog');
const specs=[];
for(const [id,count] of Object.entries(counts)){
 const rows=(await readFile(join(temp,id+'.jsonl'),'utf8')).trimEnd().split('\n').map(JSON.parse);
 if(rows.length!==count)throw Error('Invalid EIA shard');
 const file=id+'.json.gz',domain=id.startsWith('eia-emiss-')?'environment':'energy';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain,source:'eia',prefix:id+'-'});
}
await replaceSourcePacks('eia',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^eia-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
const archives={};for(const name of ['SEDS','INTL','COAL','NG','PET','EMISS','STEO','ELEC'])
 archives[name]=await read('.cache/eia/'+name+'.zip.json');
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed,shards:specs.length,archives,
 scope:'EIA bulk time-series metadata with copyright explicitly marked None. No observations are copied. Series API access requires an EIA key.'},null,2)+'\n');
console.log('Indexed '+indexed+' EIA series in '+specs.length+' shards.');
