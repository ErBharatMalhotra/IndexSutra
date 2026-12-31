import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {indiaPostPin,INDIA_POST_MIRROR} from '../src/indiapost.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/indiapost-manifest.json'),cache=join(root,'.cache');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
await mkdir(cache,{recursive:true});
const csv=join(cache,'indiapost-2019.csv'),tar=join(cache,'indiapost-pin.tar.gz');
const revision='9903190eb2073826f869f0c384bb83a34a21ebd5';
async function download(url,target){
 for(let i=0;i<5;i++){
  try{const r=await fetch(url,{signal:AbortSignal.timeout(180000)});if(!r.ok)throw Error('HTTP '+r.status);
   const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length<100000)throw Error('Incomplete archive');
   await writeFile(target,bytes);return;
  }catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,3000*2**i));}
 }
}
if(!process.argv.includes('--local')){
 await download(INDIA_POST_MIRROR,csv);
 await download('https://codeload.github.com/IndiaPost/pin/tar.gz/'+revision,tar);
}
const bytes=await readFile(csv),digest=createHash('sha256').update(bytes).digest('hex');
if(process.argv.includes('--refresh') && old.csvSha256===digest && old.fallbackRevision===revision){
 await writeFile(path,JSON.stringify({...old,checkedAt:new Date().toISOString()},null,2)+'\n');process.exit(0);
}
const extract=(script,file)=>JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',
 [join(root,'scripts',script),file],{maxBuffer:128*1024*1024}));
const rows=extract('extract-indiapost-csv.py',csv),legacy=extract('extract-indiapost.py',tar);
const pins=new Map(),fallback=new Map();
function collect(list,target){for(const row of list){const pin=row.pincode;if(!/^[1-9][0-9]{5}$/.test(pin || ''))continue;
 if(!target.has(pin))target.set(pin,[]);target.get(pin).push(row);}}
collect(rows,pins);collect(legacy,fallback);
if(pins.size<18000 || rows.length<150000 || fallback.size<8000)throw Error('Incomplete India Post snapshots');
const groups=new Map();let indexed=0,fallbackPins=0;
for(const [pin,offices] of new Map([...fallback,...pins])){
 const governmentCsv=pins.has(pin);
 const row=indiaPostPin(pin,offices,governmentCsv?digest:revision,governmentCsv?'2019-05-30':'2015-04-12',{governmentCsv});
 if(!row)continue;if(!governmentCsv)fallbackPins++;
 if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);indexed++;
}
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8')),previous=registry.filter(p=>p.source==='indiapost');
const specs=[];for(const [id,entries] of groups){
 entries.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(entries)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'geography',source:'indiapost',prefix:id+'-'});
}
await replaceSourcePacks('indiapost',specs);
for(const p of previous)if(!groups.has(p.id) && /^indiapost-\d{2}\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),csvSha256:digest,indexed,officeRows:rows.length,
 fallbackPins,fallbackRevision:revision,source:INDIA_POST_MIRROR,scope:'Government of India Department of Posts CSV dated by filename 2019-05-30, mirrored by CivicDataLab. Missing PINs retain the 2015 India Post repository snapshot. Lookup links are third-party.'},null,2)+'\n');
console.log('Indexed '+indexed+' historical PINs, including '+fallbackPins+' older fallback PINs.');
