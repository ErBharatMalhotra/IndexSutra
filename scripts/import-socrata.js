import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root,canonicalUrl} from '../src/catalog.js';
import {socrataTopics,socrataRecord} from '../src/socrata.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/socrata-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('Socrata is within its weekly refresh window.');process.exit(0);
}
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='socrata');
const own=new Set(old.map(p=>p.file)),rows=new Map(),occupied=new Set();
for(const p of old)for(const r of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))))rows.set(r.url,r);
function collect(text){
 if(!text.includes('/d/'))return;
 for(const row of [JSON.parse(text)].flat()){
  if(typeof row.url==='string' && /\/d\/[a-z0-9]{4}-[a-z0-9]{4}/i.test(row.url))
   try{occupied.add(canonicalUrl(row.url));}catch{}
 }
}
for(const file of await readdir(join(root,'data/resources')))if(file.endsWith('.json'))collect(await readFile(join(root,'data/resources',file),'utf8'));
for(const file of await readdir(join(root,'data/indexes'))){
 if(own.has(file)||!/\.json(?:\.gz)?$/.test(file))continue;
 const b=await readFile(join(root,'data/indexes',file));collect((file.endsWith('.gz')?gunzipSync(b):b).toString('utf8'));
}
const counts={};let accepted=0;
for(const [domain,terms] of Object.entries(socrataTopics)){
 counts[domain]=0;
 for(const term of terms){
  const url=new URL('https://api.us.socrata.com/api/catalog/v1');
  url.search=new URLSearchParams({q:term,only:'datasets',limit:'1000'});
  let response;
  for(let attempt=0;attempt<4;attempt++){
   response=await fetch(url,{signal:AbortSignal.timeout(60000)});
   if(response.status!==429 && response.status<500)break;
   await new Promise(r=>setTimeout(r,(attempt+1)*3000));
  }
  if(!response.ok)throw Error('Socrata HTTP '+response.status+' for '+term);
  const body=await response.json();if(!Array.isArray(body.results))throw Error('Invalid Socrata response');
  for(const item of body.results){
   const row=socrataRecord(item,domain,term);if(!row || occupied.has(canonicalUrl(row.url)))continue;
   if(rows.has(row.url) && rows.get(row.url).domain!==domain)continue;
   rows.set(row.url,row);accepted++;
  }
  await new Promise(r=>setTimeout(r,300));
 }
}
if(!accepted)throw Error('No eligible Socrata records; preserving previous snapshot');
for(const row of rows.values())counts[row.domain]++;
const groups=new Map();for(const row of rows.values()){
 if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
const specs=[];
for(const [id,items] of groups){
 items.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain:items[0].domain,source:'socrata',prefix:id+'-'});
}
await replaceSourcePacks('socrata',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.size,counts,
 scope:'Official .gov datasets with explicit public-domain, CC0 or CC BY metadata and a matching title. First 1000 results per term; accumulated across refreshes. No dataset rows copied.'},null,2)+'\n');
console.log('Indexed '+rows.size+' official Socrata datasets across '+groups.size+' domains.');
