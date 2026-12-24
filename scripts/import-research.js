import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';
const read = async path => JSON.parse(await readFile(join(root,path),'utf8'));
const write = async (path,value) => writeFile(join(root,path),JSON.stringify(value,null,2)+'\n');
const topics = await read('data/research-topics.json'), domains = Object.keys(topics);
const baseExisting = new Set((await loadCatalog({includeUnavailable:true,excludeIndexes:domains.map(d => 'papers-'+d+'.json')})).map(e => canonicalUrl(e.url)));
const existing = new Set(baseExisting);
let manifest = {};
try { manifest = await read('data/research-manifest.json'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const refresh = process.argv.includes('--refresh'), day = Math.floor(Date.now()/86400000)%domains.length;
const sleep = ms => new Promise(r => setTimeout(r,ms));
const clean = s => String(s || '').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<')
  .replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const outputs = {};
for (let i=0; i<domains.length; i++) {
  const domain = domains[i], path = 'data/indexes/papers-'+domain+'.json';
  if (refresh && manifest[domain] && i !== day) {
    outputs[domain] = await read(path);
    continue;
  }
  const [query,pattern] = topics[domain], match = new RegExp(pattern,'i');
  const url = new URL('https://api.crossref.org/works');
  url.search = new URLSearchParams({'query.title':query,'filter':'type:journal-article,from-pub-date:2018-01-01',
    rows:'500',select:'DOI,title,container-title,published,type'});
  let data;
  for (let attempt=0; attempt<4; attempt++) {
    const response = await fetch(url,{headers:{'User-Agent':'IndexSutra/0.1 (https://github.com/ErBharatMalhotra/IndexSutra)'},
      signal:AbortSignal.timeout(60000)});
    if (response.ok) { data = await response.json(); break; }
    if (![429,500,502,503,504].includes(response.status) || attempt === 3) throw Error(domain+': HTTP '+response.status);
    await sleep(Math.min(60000,Number(response.headers.get('retry-after') || 10)*1000));
  }
  if (!Array.isArray(data?.message?.items)) throw Error(domain+': invalid Crossref response');
  const records = [];
  for (const item of data.message.items) {
    const doi = String(item.DOI || '').toLowerCase(), title = clean(item.title?.[0]), journal = clean(item['container-title']?.[0]);
    const year = item.published?.['date-parts']?.[0]?.[0];
    if (!/^10\.\d{4,9}\/\S+$/.test(doi) || !title || !journal || !year || !match.test(title) ||
        /^(retraction|withdrawal|correction|erratum|corrigendum)\b/i.test(title)) continue;
    const target = 'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/');
    const key = canonicalUrl(target);
    if (existing.has(key)) continue;
    existing.add(key);
    records.push({id:'paper-'+createHash('sha256').update(doi).digest('hex').slice(0,20),
      type:'paper',domain,name:title.slice(0,500),summary:('Journal article in '+journal+' ('+year+').').slice(0,240),
      url:key,source:'https://api.crossref.org/works/'+encodeURIComponent(doi),tags:[domain,'research','doi'],
      pricing:'unknown',reviewedAt:null,crossrefSource:{doi,journal,year}});
  }
  outputs[domain] = records;
  manifest[domain] = {query,checkedAt:new Date().toISOString().slice(0,10),rows:data.message.items.length};
  console.log(domain+': '+records.length+' matching records');
  await sleep(1500);
}
// Deduplicate across topic snapshots in a stable order, including retained snapshots.
const used = new Set();
for (const domain of domains) {
  const records = outputs[domain].filter(e => {
    const key = canonicalUrl(e.url);
    if (used.has(key) || baseExisting.has(key)) return false;
    used.add(key); return true;
  });
  await write('data/indexes/papers-'+domain+'.json',records);
  manifest[domain].indexed = records.length;
}
await write('data/research-manifest.json',manifest);
