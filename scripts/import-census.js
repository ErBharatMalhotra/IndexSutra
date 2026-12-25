import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';
import { censusRecord } from '../src/census.js';
const feed = 'https://api.census.gov/data.json', manifest = join(root,'data/census-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifest,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('Census catalog is within its weekly refresh window.'); process.exit(0);
}
const response = await fetch(feed,{signal:AbortSignal.timeout(120000)});
if (!response.ok) throw Error('Census HTTP '+response.status);
const data = await response.json();
if (!Array.isArray(data.dataset) || data.dataset.length < 1000) throw Error('Incomplete Census catalog');
const existing = new Set((await loadCatalog({includeUnavailable:true,excludeIndexes:['census.json']}))
  .map(e => canonicalUrl(e.url)));
const records = [], seen = new Set();
for (const item of data.dataset) {
  const r = censusRecord(item);
  if (!r || seen.has(r.identifier) || existing.has(canonicalUrl(r.endpoint))) continue;
  seen.add(r.identifier); existing.add(canonicalUrl(r.endpoint));
  records.push({id:'census-'+createHash('sha256').update(r.identifier).digest('hex').slice(0,20),
    type:'dataset',domain:r.domain,name:r.title.slice(0,500),summary:'U.S. Census Bureau dataset catalog · '+r.identifier.split('/').at(-1),
    url:r.endpoint,source:feed,tags:[r.domain,'census','dataset'],pricing:'unknown',reviewedAt:null,
    censusSource:{identifier:r.identifier,license:'CC0-1.0'}});
}
if (records.length < 500) throw Error('Unexpectedly small Census import');
records.sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/census.json'),JSON.stringify(records,null,2)+'\n');
await writeFile(manifest,JSON.stringify({feed,checkedAt:new Date().toISOString().slice(0,10),indexed:records.length},null,2)+'\n');
console.log('Indexed '+records.length+' Census datasets.');
