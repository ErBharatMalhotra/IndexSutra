import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {existingDois} from '../src/openalex-works.js';
import {licensedArticle} from '../src/crossref-licensed.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const topics=await read('data/research-topics.json'),domains=Object.keys(topics).sort();
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='crossreflicensed'),prior=new Map();
for(const p of old)prior.set(p.domain,JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))));
let manifest={domains:{}};try{manifest=await read('data/crossref-licensed-manifest.json');}catch(e){if(e.code!=='ENOENT')throw e;}
const refresh=process.argv.includes('--refresh'),day=Math.floor(Date.now()/86400000)%7;
const requested=domains.filter((d,i)=>!prior.has(d) || !refresh || i%7===day);
const used=await existingDois(root,old.map(p=>p.file)),results=new Map(prior);
for(const [d,rows] of prior)if(!requested.includes(d))for(const r of rows)used.add(r.crossrefLicenseSource.doi);
const cache=join(root,'.cache','crossref-licensed');await mkdir(cache,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fetchItems(domain){
  const u=new URL('https://api.crossref.org/works');
  u.search=new URLSearchParams({'query.title':topics[domain][0],
    filter:'type:journal-article,from-pub-date:2018-01-01,license.url:https://creativecommons.org/licenses/by/4.0/',
    rows:'1000',select:'DOI,title,container-title,published,type,license'});
  const file=join(cache,domain+'.json');
  try{const c=JSON.parse(await readFile(file,'utf8'));if(c.url===u.href && Date.now()-c.at<86400000)return c.items;}
  catch(e){if(e.code!=='ENOENT')throw e;}
  for(let attempt=0;attempt<5;attempt++){
    let r;
    try{r=await fetch(u,{headers:{'User-Agent':'IndexSutra/0.1 (https://github.com/ErBharatMalhotra/IndexSutra)'},signal:AbortSignal.timeout(90000)});}
    catch(e){if(attempt===4)throw e;}
    if(r?.ok){
      const j=await r.json();if(!Array.isArray(j.message?.items))throw Error('Invalid Crossref response');
      await writeFile(file,JSON.stringify({url:u.href,at:Date.now(),items:j.message.items}));return j.message.items;
    }
    if(r && ![429,500,502,503,504].includes(r.status))throw Error('Crossref HTTP '+r.status);
    await sleep(Math.min(60000,Math.max(Number(r?.headers.get('retry-after'))*1000 || 0,3000*2**attempt)));
  }
  throw Error('Crossref retries exhausted');
}
for(const domain of requested){
  const items=await fetchItems(domain),pattern=new RegExp(topics[domain][1],'i'),rows=[];
  for(const item of items){
    const r=licensedArticle(item,domain,pattern);
    if(!r || used.has(r.crossrefLicenseSource.doi))continue;
    used.add(r.crossrefLicenseSource.doi);rows.push(r);
  }
  if(rows.length<20 && prior.has(domain)){
    for(const r of prior.get(domain))used.add(r.crossrefLicenseSource.doi);continue;
  }
  if(!rows.length)continue;
  results.set(domain,rows.sort((a,b)=>a.id.localeCompare(b.id)));
  manifest.domains[domain]={checkedAt:new Date().toISOString(),indexed:rows.length};
  console.log(domain+': '+rows.length+' licensed articles');await sleep(1200);
}
if(results.size<20)throw Error('Incomplete licensed Crossref coverage');
const specs=[];
for(const [domain,rows] of results){
  const id='ccarticle-'+domain,file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'crossreflicensed',prefix:id+'-'});
}
await replaceSourcePacks('crossreflicensed',specs);
manifest.indexed=[...results.values()].reduce((n,r)=>n+r.length,0);
manifest.scope='Crossref journal articles since 2018, title-matched by topic, with a source-declared effective CC BY license for the version of record. Metadata only.';
await writeFile(join(root,'data/crossref-licensed-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Indexed '+manifest.indexed+' licensed articles in '+results.size+' domains.');
