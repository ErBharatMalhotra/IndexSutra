import {readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {usCodeIdentifier,usCodeSection} from '../src/uscode.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/uscode-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('US Code snapshot is within its weekly refresh window.');process.exit(0);
}
execFileSync(process.platform==='win32'?'python':'python3',['scripts/fetch-uscode.py'],{cwd:root,stdio:'inherit'});
const meta=await read('.cache/uscode/current.json'),registry=await read('data/pack-registry.json');
const old=registry.filter(p=>p.source==='uscode'),oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const bytes=await readFile(join(root,dir,file)),parsed=JSON.parse(file.endsWith('.gz')?gunzipSync(bytes):bytes);
 for(const row of Array.isArray(parsed)?parsed:[parsed]){const id=usCodeIdentifier(row.url);if(id)existing.add(id);}
}
const groups=new Map(),ids=new Set();
for await(const line of createInterface({input:createReadStream(join(root,'.cache/uscode',meta.release+'.jsonl')),crlfDelay:Infinity})){
 const row=usCodeSection(JSON.parse(line),meta.release);if(!row)continue;
 const id=row.usCodeSource.identifier;if(ids.has(id) || existing.has(id))continue;
 ids.add(id);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
if(ids.size<20000 || groups.size<40)throw Error('Incomplete US Code catalog');
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:'law',source:'uscode',prefix:id+'-'});
}
await replaceSourcePacks('uscode',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^uscode-t\d+[a-z]?\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({...meta,checkedAt:new Date().toISOString(),indexed:ids.size,titles:groups.size,
 scope:'USLM section identifiers and headings from the official US Code release. Reserved, repealed, transferred and omitted headings excluded. No statutory text indexed.'},null,2)+'\n');
console.log('Indexed '+ids.size+' US Code sections in '+groups.size+' titles.');
