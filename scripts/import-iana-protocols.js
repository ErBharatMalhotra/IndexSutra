import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {csvRows} from '../src/iana.js';
import {registries,protocolRecord} from '../src/iana-protocols.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/iana-protocols-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const groups=new Map(),counts={},hash=createHash('sha256');
for(const reg of registries){
 const response=await fetch('https://www.iana.org/assignments/'+reg[0],{signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error('IANA HTTP '+response.status);
 const text=await response.text();hash.update(text);
 const [header,...rows]=csvRows(text);
 if(!header.includes(reg[1]))throw Error('Invalid registry '+reg[0]);
 const seen=new Set();
 for(const values of rows){
  const item=protocolRecord(reg,Object.fromEntries(header.map((k,i)=>[k,values[i]])));
  if(!item || seen.has(item.id))continue;
  seen.add(item.id);if(!groups.has(item.pack))groups.set(item.pack,[]);
  groups.get(item.pack).push(item);
 }
 if(seen.size<20 || old.counts?.[reg[0]] && seen.size<old.counts[reg[0]]*0.9)throw Error('Incomplete registry '+reg[0]);
 counts[reg[0]]=seen.size;
}
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:rows[0].domain,source:'ianaprotocols',prefix:id+'-'});
}
await replaceSourcePacks('ianaprotocols',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),counts,sha256:hash.digest('hex')},null,2)+'\n');
