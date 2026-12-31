import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createWriteStream} from 'node:fs';
import {root} from '../src/catalog.js';
import {indiaPostPin} from '../src/indiapost.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/indiapost-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
const headers={'User-Agent':'IndexSutra','Accept':'application/vnd.github+json'};
if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
const response=await fetch('https://api.github.com/repos/IndiaPost/pin/commits/master',{headers,signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('India Post commit HTTP '+response.status);
const commit=await response.json(),revision=commit.sha,date=String(commit.commit?.author?.date || '').slice(0,10);
if(!/^[a-f0-9]{40}$/.test(revision) || !/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid India Post revision');
if(old.revision===revision){await writeFile(path,JSON.stringify({...old,checkedAt:new Date().toISOString()},null,2)+'\n');process.exit(0);}
const cache=join(root,'.cache');await mkdir(cache,{recursive:true});const archive=join(cache,'indiapost-pin.tar.gz');
if(!process.argv.includes('--local')){
 const r=await fetch('https://codeload.github.com/IndiaPost/pin/tar.gz/'+revision,{signal:AbortSignal.timeout(180000)});
 if(!r.ok || !r.body)throw Error('India Post archive HTTP '+r.status);
 await pipeline(Readable.fromWeb(r.body),createWriteStream(archive));
}
const rows=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',[join(root,'scripts/extract-indiapost.py'),archive],{maxBuffer:64*1024*1024}));
const pins=new Map();for(const row of rows){const pin=row.pincode;if(!/^[1-9][0-9]{5}$/.test(pin || ''))continue;
 if(!pins.has(pin))pins.set(pin,[]);pins.get(pin).push(row);}
const groups=new Map();let indexed=0;
for(const [pin,offices] of pins){const row=indiaPostPin(pin,offices,revision,date);if(!row)continue;
 if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);indexed++;}
if(indexed<5000)throw Error('Incomplete India Post snapshot');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8')),previous=registry.filter(p=>p.source==='indiapost');
const specs=[];for(const [id,entries] of groups){
 entries.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(entries)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'geography',source:'indiapost',prefix:id+'-'});
}
await replaceSourcePacks('indiapost',specs);
for(const p of previous)if(!groups.has(p.id) && /^indiapost-\d{2}\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),revision,sourceDate:date,indexed,officeRows:rows.length,
 source:'https://github.com/IndiaPost/pin',scope:'Historical India Post repository snapshot. One record per PIN; current delivery status is not verified.'},null,2)+'\n');
console.log('Indexed '+indexed+' historical India Post PIN codes.');
