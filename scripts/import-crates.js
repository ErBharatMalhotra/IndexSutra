import{readFile,writeFile,readdir,rm}from'node:fs/promises';
import{join}from'node:path';import{gzipSync,gunzipSync}from'node:zlib';import{execFileSync}from'node:child_process';
import{root}from'../src/catalog.js';import{crateRecord}from'../src/crates.js';
import{replaceSourcePacks}from'../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8')),path=join(root,'data/crates-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<30*86400000){
 console.log('Crates registry is within its monthly refresh window.');process.exit(0);
}
execFileSync('python',['scripts/extract-crates.py'],{cwd:root,stdio:'inherit'});
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='crates');
const oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const b=await readFile(join(root,dir,file)),rows=JSON.parse(file.endsWith('.gz')?gunzipSync(b):b);
 for(const r of Array.isArray(rows)?rows:[rows])if(r.url?.startsWith('https://crates.io/crates/'))
  existing.add(r.url.split('/')[4]?.split(/[/?#]/)[0].toLowerCase());
}
const text=await readFile(join(root,'.cache/crates-registry/records.jsonl'),'utf8');
const groups=new Map(),ids=new Set(),names=new Set(),domains={};let indexed=0;
for(const line of text.split('\n')){
 if(!line)continue;
 const row=crateRecord(JSON.parse(line));if(!row || existing.has(row.name.toLowerCase()))continue;
 const {id,name}=row.crateSource;
 if(ids.has(id) || names.has(name.toLowerCase()))throw Error('Duplicate crate');
 ids.add(id);names.add(name.toLowerCase());
 if(!groups.has(row.pack))groups.set(row.pack,[]);
 groups.get(row.pack).push(row);indexed++;domains[row.domain]=(domains[row.domain]||0)+1;
}
if(indexed<100000 || Object.keys(domains).length<8)throw Error('Incomplete crates catalog');
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:rows[0].domain,source:'crates',prefix:id+'-'});
}
await replaceSourcePacks('crates',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^crate-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
const snapshot=await read('.cache/crates-registry/manifest.json');
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed,domains,snapshot,
 scope:'Public crates.io dump, default non-yanked versions. License is the registry-declared value, not independently verified. Categories determine the primary domain.'},null,2)+'\n');
console.log('Indexed '+indexed+' Rust crates in '+Object.keys(domains).length+' domains.');

