import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {brandedFood} from '../src/fdc-branded.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/fdc-branded-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-fdc-branded.py'],{cwd:root,stdio:'inherit'});
const snapshot=await read('.cache/fdc-branded/snapshot.json');
if(old.sha256===snapshot.sha256){console.log('USDA branded archive unchanged.');process.exit(0);}
const registry=await read('data/pack-registry.json'),previous=registry.filter(p=>p.source==='fdcbranded');
const temp=join(root,'.cache/fdc-branded/shards');await mkdir(temp,{recursive:true});
const streams=new Map(),counts=new Map();let count=0;
for await(const line of createInterface({input:createReadStream(join(root,'.cache/fdc-branded/records.jsonl')),crlfDelay:Infinity})){
  if(!line)continue;
  const row=brandedFood(JSON.parse(line));if(!row)throw Error('Invalid branded food');
  if(!streams.has(row.pack)){
    streams.set(row.pack,createWriteStream(join(temp,row.pack+'.jsonl'),{flags:'w'}));counts.set(row.pack,0);
  }
  if(!streams.get(row.pack).write(JSON.stringify(row)+'\n'))await once(streams.get(row.pack),'drain');
  counts.set(row.pack,counts.get(row.pack)+1);count++;
}
await Promise.all([...streams.values()].map(async s=>{s.end();await once(s,'finish');}));
if(count!==snapshot.indexed || count<100000 || streams.size!==256)throw Error('Incomplete branded-food catalog');
const specs=[];
for(const [id,expected] of counts){
  const rows=(await readFile(join(temp,id+'.jsonl'),'utf8')).trimEnd().split('\n').map(JSON.parse);
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  if(rows.length!==expected || new Set(rows.map(r=>r.id)).size!==expected)throw Error('Duplicate branded food');
  const file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain:'food',source:'fdcbranded',prefix:id+'-'});
}
await replaceSourcePacks('fdcbranded',specs);
for(const p of previous)if(!specs.some(s=>s.file===p.file) && /^fdc-brand-[a-f0-9]{2}\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({...snapshot,checkedAt:new Date().toISOString(),license:'CC0-1.0',
  scope:'Branded foods with a barcode, brand and market country, excluding discontinued records. Latest modified record per barcode and country.'},null,2)+'\n');
console.log('Indexed '+count+' USDA branded foods in '+specs.length+' shards.');
