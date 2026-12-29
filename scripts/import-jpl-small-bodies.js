import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {smallBodyRecord} from '../src/jpl-small-bodies.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/jpl-small-bodies-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
const rows=[],seen=new Set(),pageSize=5000;let expected;
for(let offset=0;;offset+=pageSize){
 const url=new URL('https://ssd-api.jpl.nasa.gov/sbdb_query.api');
 url.search=new URLSearchParams({'sb-cdata':JSON.stringify({AND:['name|DF']}),fields:'spkid,full_name,name,kind,class',sort:'spkid',limit:String(pageSize),'limit-from':String(offset)});
 let response;
 for(let attempt=0;attempt<4;attempt++){
  response=await fetch(url,{signal:AbortSignal.timeout(120000)});
  if(response.status!==429 && response.status<500)break;
  await new Promise(r=>setTimeout(r,(attempt+1)*5000));
 }
 if(!response.ok)throw Error('JPL HTTP '+response.status);
 const body=await response.json();
 if(body.signature?.version!=='1.0'||!Array.isArray(body.fields)||!Array.isArray(body.data))throw Error('Unexpected JPL response');
 const count=Number(body.count);
 if(!Number.isSafeInteger(count)||count<10000||expected!=null && count!==expected)throw Error('JPL count changed during pagination');
 expected=count;
 for(const values of body.data){
  const row=smallBodyRecord(body.fields,values);
  if(!row||seen.has(row.id))throw Error('Invalid or duplicate JPL record');
  seen.add(row.id);rows.push(row);
 }
 if(offset+pageSize>=expected)break;
 if(body.data.length!==pageSize)throw Error('Incomplete JPL page');
 await new Promise(r=>setTimeout(r,1500));
}
if(rows.length!==expected)throw Error('JPL snapshot count mismatch');
rows.sort((a,b)=>a.id.localeCompare(b.id));
const file='jpl-small-bodies.json.gz';
await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('jplsmallbodies',[{id:'jpl-small-bodies',file,domain:'astronomy',source:'jplsmallbodies',prefix:'jpl-small-body-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.length,
 scope:'Named small bodies from NASA/JPL SBDB Query API. Catalog metadata only; consult JPL for current orbital data.'},null,2)+'\n');
console.log('Indexed '+rows.length+' named JPL small bodies.');
