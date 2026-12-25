import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

const feed = 'https://api.worldbank.org/v2/indicator?source=2&format=json&per_page=20000';
const manifestPath = join(root,'data/worldbank-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('World Bank indicator catalog is within its weekly refresh window.');
  process.exit(0);
}
const response = await fetch(feed,{signal:AbortSignal.timeout(120000)});
if (!response.ok) throw Error('World Bank HTTP '+response.status);
const [meta,items] = await response.json();
if (!Array.isArray(items) || Number(meta.pages) !== 1 || items.length < 1000)
  throw Error('Incomplete World Bank response');
const topics = {1:'agriculture',2:'business',3:'finance',4:'education',5:'energy',6:'environment',
  7:'finance',8:'health',9:'infrastructure',10:'business',11:'finance',12:'business',13:'government',
  14:'science',15:'government',16:'engineering',17:'government',18:'government',19:'environment',
  20:'finance',21:'business'};
const existing = new Set((await loadCatalog({includeUnavailable:true,excludeIndexes:['worldbank.json']}))
  .map(e => canonicalUrl(e.url)));
const records = [], seen = new Set();
for (const item of items) {
  const code = String(item.id || ''), name = String(item.name || '').trim();
  if (!/^[A-Z0-9.]+$/.test(code) || !name || item.source?.id !== '2' || seen.has(code)) continue;
  const topic = item.topics?.find(t => topics[t.id]);
  if (!topic) continue;
  const url = 'https://data.worldbank.org/indicator/'+code;
  if (existing.has(canonicalUrl(url))) continue;
  seen.add(code);
  records.push({id:'worldbank-'+createHash('sha256').update(code).digest('hex').slice(0,20),
    type:'dataset',domain:topics[topic.id],name:name.slice(0,500),
    summary:('World Development Indicators · '+code+' · '+String(topic.value).trim()).slice(0,240),
    url,source:'https://api.worldbank.org/v2/indicator/'+code+'?source=2&format=json',
    tags:[topics[topic.id],'world-bank','indicator'],pricing:'unknown',reviewedAt:null,
    worldBankSource:{code,sourceId:'2',topic:String(topic.id),organization:String(item.sourceOrganization || '').slice(0,300)}});
}
if (records.length < 1000) throw Error('Unexpectedly small World Bank catalog');
records.sort((a,b) => a.worldBankSource.code.localeCompare(b.worldBankSource.code));
await writeFile(join(root,'data/indexes/worldbank.json'),JSON.stringify(records,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({feed,checkedAt:new Date().toISOString().slice(0,10),rows:items.length,indexed:records.length},null,2)+'\n');
console.log('Indexed '+records.length+' World Bank indicators.');
