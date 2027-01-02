import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {csvRows} from '../src/iana.js';
import {ianaService} from '../src/iana-services.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/iana-services-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const response=await fetch('https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.csv',
 {signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('IANA HTTP '+response.status);
const text=await response.text(),[header,...rows]=csvRows(text),items=[],seen=new Set();
if(!['Service Name','Port Number','Transport Protocol'].every(k=>header.includes(k)))throw Error('Invalid IANA CSV');
for(const row of rows){
 const item=ianaService(Object.fromEntries(header.map((k,i)=>[k,row[i]])));
 if(!item || seen.has(item.id))continue;
 seen.add(item.id);items.push(item);
}
if(items.length<5000 || old.indexed && items.length<old.indexed*0.9)throw Error('Incomplete service registry');
items.sort((a,b)=>a.id.localeCompare(b.id));
const file='iana-services.json.gz';
await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
await replaceSourcePacks('ianaservices',[{id:'iana-services',file,domain:'infrastructure',source:'ianaservices',prefix:'iana-service-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:items.length,
 sha256:createHash('sha256').update(text).digest('hex'),scope:'Named IANA service and transport registrations.'},null,2)+'\n');
console.log('Indexed '+items.length+' IANA services.');
