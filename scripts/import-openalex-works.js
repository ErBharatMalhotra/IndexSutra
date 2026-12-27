import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { selectWorkTopics, openAlexWork, existingDois } from '../src/openalex-works.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const read=async path=>JSON.parse(await readFile(join(root,path)));
const manifestPath='data/openalex-works-manifest.json';
let manifest={domains:{}};
try { manifest=await read(manifestPath); } catch (error) { if (error.code!=='ENOENT') throw error; }
const registry=await read('data/pack-registry.json'), topicPacks=registry.filter(p=>p.source==='openalex');
const old=registry.filter(p=>p.source==='openalexworks'), topics=new Map(), prior=new Map();
for (const p of topicPacks) topics.set(p.domain,JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))));
for (const p of old) prior.set(p.domain,JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))));
// Include curated DOI links and all domains, not just OpenAlex topic domains.
const used=await existingDois(root,old.map(p=>p.file));
const domains=[...topics.keys()].sort(), refresh=process.argv.includes('--refresh');
const day=Math.floor(Date.now()/86400000)%7;
const requested=domains.filter((d,i)=>!refresh || !prior.has(d) || i%7===day);
for (const [domain,rows] of prior) if (!requested.includes(domain))
  for (const row of rows) used.add(row.openAlexWorkSource.doi);
const results=new Map(prior);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for (const domain of requested) {
  const ids=selectWorkTopics(topics.get(domain));
  if (!ids.length) continue;
  const rows=[];
  for (let page=1;page<=12 && rows.length<1000;page++) {
    const url=new URL('https://api.openalex.org/works');
    url.search=new URLSearchParams({filter:'primary_topic.id:'+ids.join('|')+',type:article,is_retracted:false',
      per_page:'200',page:String(page),sort:'cited_by_count:desc',
      select:'id,doi,display_name,publication_year,primary_topic,open_access,type,is_retracted'});
    if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key',process.env.OPENALEX_API_KEY);
    let response;
    for (let attempt=0;attempt<5;attempt++) {
      response=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if (response.ok || ![429,500,502,503,504].includes(response.status)) break;
      await sleep(Math.min(60000,5000*2**attempt));
    }
    if (!response?.ok) throw Error(domain+': OpenAlex HTTP '+response?.status);
    const body=await response.json();
    if (!Array.isArray(body.results)) throw Error('Invalid OpenAlex response');
    for (const item of body.results) {
      const row=openAlexWork(item,domain);
      if (!row || used.has(row.openAlexWorkSource.doi)) continue;
      used.add(row.openAlexWorkSource.doi); rows.push(row);
      if (rows.length===1000) break;
    }
    if (body.results.length<200) break;
    await sleep(300);
  }
  if (rows.length<100 && prior.has(domain)) continue;
  if (!rows.length) continue;
  results.set(domain,rows.sort((a,b)=>a.id.localeCompare(b.id)));
  manifest.domains[domain]={checkedAt:new Date().toISOString(),indexed:rows.length,topics:ids};
  console.log(domain+': '+rows.length+' articles');
}
if (results.size<20) throw Error('Incomplete OpenAlex work coverage');
const specs=[];
for (const [domain,rows] of results) {
  const id='oawork-'+domain,file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'openalexworks',prefix:id+'-'});
}
await replaceSourcePacks('openalexworks',specs);
manifest.indexed=[...results.values()].reduce((n,rows)=>n+rows.length,0);
manifest.scope='DOI-bearing non-retracted articles, sampled by citation count from diverse topic filters. Metadata only; OpenAlex CC0.';
await writeFile(join(root,manifestPath),JSON.stringify(manifest,null,2)+'\n');
