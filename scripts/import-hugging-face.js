import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root,canonicalUrl} from '../src/catalog.js';
import {huggingFaceRecord} from '../src/hugging-face.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/hugging-face-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('Hugging Face is within its weekly refresh window.');process.exit(0);
}
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='huggingface');
const own=new Set(old.map(p=>p.file)),rows=new Map(),occupied=new Set();
for(const p of old)for(const r of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))))rows.set(r.url,r);
function collect(text){
 if(!text.includes('huggingface.co'))return;
 for(const r of [JSON.parse(text)].flat())if(typeof r.url==='string' && r.url.includes('huggingface.co'))
  try{occupied.add(canonicalUrl(r.url));}catch{}
}
for(const f of await readdir(join(root,'data/resources')))if(f.endsWith('.json'))collect(await readFile(join(root,'data/resources',f),'utf8'));
for(const f of await readdir(join(root,'data/indexes'))){
 if(own.has(f)||!/\.json(?:\.gz)?$/.test(f))continue;
 const b=await readFile(join(root,'data/indexes',f));collect((f.endsWith('.gz')?gunzipSync(b):b).toString('utf8'));
}
const counts={};
for(const kind of ['models','datasets']){
 let next='https://huggingface.co/api/'+kind+'?limit=500&sort=downloads&direction=-1&full=true';
 let accepted=0;
 for(let page=0;next && page<10;page++){
  const url=new URL(next);
  if(url.origin!=='https://huggingface.co' || url.pathname!=='/api/'+kind)throw Error('Invalid pagination URL');
  let response;
  for(let attempt=0;attempt<5;attempt++){
   response=await fetch(url,{signal:AbortSignal.timeout(60000)});
   if(response.status!==429 && response.status<500)break;
   await new Promise(r=>setTimeout(r,3000*(attempt+1)));
  }
  if(!response.ok)throw Error('Hugging Face HTTP '+response.status);
  const items=await response.json();if(!Array.isArray(items))throw Error('Invalid Hub response');
  for(const item of items){
   const r=huggingFaceRecord(item,kind);
   if(!r || occupied.has(canonicalUrl(r.url)))continue;
   rows.set(r.url,r);accepted++;
  }
  next=response.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/)?.[1] || null;
  await new Promise(r=>setTimeout(r,1000));
 }
 if(!accepted)throw Error('No eligible Hub '+kind);
 counts[kind]=accepted;
}
const groups=new Map();for(const row of rows.values()){
 if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
const specs=[];
for(const [id,items] of groups){
 items.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain:'ai',source:'huggingface',prefix:id+'-'});
}
await replaceSourcePacks('huggingface',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.size,observed:counts,
 scope:'Up to 5,000 public models and 5,000 datasets sorted by downloads per refresh. Accumulated listings; gated access and licenses vary. No model weights or dataset rows copied.'},null,2)+'\n');
console.log('Indexed '+rows.size+' Hugging Face resources.');
