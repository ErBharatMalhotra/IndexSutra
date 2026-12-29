import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {csvRows,mediaTypeRecord} from '../src/iana.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/iana-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000){
 console.log('IANA is within its weekly refresh window.');process.exit(0);
}
const groups=new Map(),seen=new Set();
for(const category of ['application','audio','font','image','message','model','multipart','text','video']){
 const url='https://www.iana.org/assignments/media-types/'+category+'.csv';
 const r=await fetch(url,{signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error('IANA HTTP '+r.status);
 const [header,...rows]=csvRows(await r.text()),index=header.indexOf('Template');
 if(index<0)throw Error('Missing IANA template column');
 for(const row of rows){
  const item=mediaTypeRecord(row[index]);
  if(!item || seen.has(item.id))continue;
  seen.add(item.id);if(!groups.has(item.pack))groups.set(item.pack,[]);
  groups.get(item.pack).push(item);
 }
}
if(seen.size<1000)throw Error('Incomplete IANA registry');
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));
 const file=id+'.json.gz';await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:rows[0].domain,source:'iana',prefix:id+'-'});
}
await replaceSourcePacks('iana',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:seen.size,
 scope:'Registered media type templates from the nine IANA CSV registries.'},null,2)+'\n');
console.log('Indexed '+seen.size+' IANA media types.');
