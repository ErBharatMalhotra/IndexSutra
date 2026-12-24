import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

const read = async path => JSON.parse(await readFile(join(root,path),'utf8'));
const write = async (path,value) => writeFile(join(root,path),JSON.stringify(value,null,2)+'\n');
const topics = await read('data/datacite-topics.json'), domains = Object.keys(topics);
const existing = new Set((await loadCatalog({includeUnavailable:true,
  excludeIndexes:domains.map(d => 'datacite-'+d+'.json')})).map(e => canonicalUrl(e.url)));
let manifest = {};
try { manifest = await read('data/datacite-manifest.json'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const refresh = process.argv.includes('--refresh'), resume = process.argv.includes('--resume');
const day = Math.floor(Date.now()/86400000)%domains.length;
const sleep = ms => new Promise(r => setTimeout(r,ms));
const clean = value => String(value || '').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const cache = join(root,'.cache','datacite');
await mkdir(cache,{recursive:true});
const raw = {};
async function fetchDomain(domain) {
  const [term] = topics[domain];
  const url = new URL('https://api.datacite.org/dois');
  url.search = new URLSearchParams({query:'titles.title:'+term,'resource-type-id':'dataset',
    'page[size]':'300','fields[dois]':'titles,types,publicationYear,publisher,doi'});
  if (resume) {
    try { const saved = JSON.parse(await readFile(join(cache,domain+'.json'),'utf8'));
      if (saved.query === url.href && Date.now()-saved.at < 7*86400000) return saved.data;
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  for (let attempt=0; attempt<5; attempt++) {
    try {
      const response = await fetch(url,{headers:{'User-Agent':'IndexSutra/0.1 (https://github.com/ErBharatMalhotra/IndexSutra)'},
        signal:AbortSignal.timeout(120000)});
      if (!response.ok) {
        if (![429,500,502,503,504].includes(response.status)) throw Error('HTTP '+response.status);
        throw Error('Retryable HTTP '+response.status);
      }
      const data = await response.json();
      if (!Array.isArray(data.data) || !data.data.length) throw Error('Empty or invalid response');
      await writeFile(join(cache,domain+'.json'),JSON.stringify({query:url.href,at:Date.now(),data:data.data}));
      return data.data;
    } catch (error) {
      if (attempt === 4 || /^HTTP 4(?!29)/.test(error.message)) throw Error(domain+': '+error.message);
      await sleep(5000*(attempt+1));
    }
  }
}
let cursor = 0;
async function worker() {
  for (;;) {
    const i = cursor++;
    if (i >= domains.length) return;
    const domain = domains[i], path = 'data/indexes/datacite-'+domain+'.json';
    if (refresh && manifest[domain] && i !== day) { raw[domain] = await read(path); continue; }
    raw[domain] = await fetchDomain(domain);
    console.log('Fetched '+domain+' ('+raw[domain].length+' records)');
    await sleep(1500);
  }
}
await Promise.all(Array.from({length:3},worker));
const seenDescriptions = new Set();
for (const domain of domains) {
  // Retained snapshots are already normalized. Rebuild from DataCite only for refreshed domains.
  const retained = refresh && manifest[domain] && domains.indexOf(domain) !== day;
  const pattern = new RegExp(topics[domain][1],'i'), records = [];
  for (const item of raw[domain]) {
    let record;
    if (retained) record = item;
    else {
      const a = item.attributes || {}, doi = clean(a.doi || item.id).toLowerCase();
      const title = clean(a.titles?.find(t => !t.titleType && (!t.lang || t.lang === 'en'))?.title ||
        a.titles?.find(t => t.lang === 'en')?.title);
      const year = Number(a.publicationYear), publisher = clean(typeof a.publisher === 'string' ? a.publisher : a.publisher?.name);
      if (a.types?.resourceTypeGeneral !== 'Dataset' || !/^10\.\d{4,9}\/\S+$/.test(doi) ||
          !title || !pattern.test(title) || !Number.isInteger(year) || year < 1500 || year > new Date().getFullYear()+1) continue;
      const url = 'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/');
      record = {id:'datacite-'+createHash('sha256').update(doi).digest('hex').slice(0,20),
        type:'dataset',domain,name:title.slice(0,500),summary:('Research dataset'+(publisher ? ' · '+publisher : '')+' ('+year+').').slice(0,240),
        url,source:'https://api.datacite.org/dois/'+doi.split('/').map(encodeURIComponent).join('/'),
        tags:[domain,'dataset','doi'],pricing:'unknown',reviewedAt:null,dataciteSource:{doi,year,publisher:publisher.slice(0,160)}};
    }
    const key = canonicalUrl(record.url);
    const descriptionKey = JSON.stringify([record.name.toLowerCase(),record.dataciteSource.publisher.toLowerCase(),record.dataciteSource.year]);
    if (existing.has(key) || seenDescriptions.has(descriptionKey)) continue;
    existing.add(key); seenDescriptions.add(descriptionKey); records.push(record);
  }
  await write('data/indexes/datacite-'+domain+'.json',records);
  if (!retained) manifest[domain] = {query:topics[domain][0],checkedAt:new Date().toISOString().slice(0,10),rows:raw[domain].length};
  manifest[domain].indexed = records.length;
  console.log(domain+': '+records.length+' indexed datasets');
}
await write('data/datacite-manifest.json',manifest);
