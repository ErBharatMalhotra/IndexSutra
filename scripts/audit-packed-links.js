import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {orderedAuditPacks} from '../src/packed-audit-order.js';
import {checkableUrl,probePublicUrl} from '../src/public-links.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const registry=await read('data/pack-registry.json');
const path=join(root,'data/public-link-checks.json');
const checks=await read('data/public-link-checks.json');
const today=new Date().toISOString().slice(0,10);
const score=s=>createHash('sha256').update(today+':'+s).digest().readUInt32BE(0);
const groups=new Map();
// Sample across packs and domains, keeping only one candidate per domain.
for(const p of registry){
 if(!groups.has(p.domain))groups.set(p.domain,[]);
 groups.get(p.domain).push(p);
}
const selected=[];
for(let [domain,packs] of groups){
 const day=Math.floor(Date.parse(today)/86400000);
 packs=orderedAuditPacks(packs,day);
 const sources=new Set();
 for(const p of packs){
  if(sources.has(p.source))continue;
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file))));
  const start=score(p.id)%rows.length;
  for(let i=0;i<rows.length;i++){
   const row=rows[(start+i)%rows.length],url=checkableUrl(row.url),previous=checks[row.id];
   if(!url || (previous?.url===row.url && Date.now()-Date.parse(previous.checkedAt)<30*86400000))continue;
   selected.push({row,url,domain});sources.add(p.source);break;
  }
  if(sources.size>=3)break;
 }
}
const hostTimes=new Map();let cursor=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function worker(){
 for(;;){
  const item=selected[cursor++];if(!item)return;
  const host=item.url.hostname,start=Math.max(Date.now(),hostTimes.get(host)||0);
  hostTimes.set(host,start+1200);await sleep(Math.max(0,start-Date.now()));
  const status=await probePublicUrl(item.url);
  checks[item.row.id]={url:item.row.url,status,checkedAt:today};
 }
}
await Promise.all(Array.from({length:8},worker));
await writeFile(path,JSON.stringify(checks,null,2)+'\n');
console.log('Sampled '+selected.length+' packed links across '+groups.size+' domains.');
