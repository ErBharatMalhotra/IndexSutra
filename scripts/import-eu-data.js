import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { EU_THEMES, euDataRecord } from '../src/eu-data.js';

const manifestPath = join(root,'data/eu-data-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('European data catalog is within its weekly refresh window.');
  process.exit(0);
}
const records = new Map(), checks = [];
for (const theme of Object.keys(EU_THEMES)) {
  const query = 'PREFIX dcat: <http://www.w3.org/ns/dcat#> PREFIX dct: <http://purl.org/dc/terms/> ' +
    'SELECT DISTINCT ?d ?title WHERE { ?d a dcat:Dataset ; dct:title ?title ; ' +
    'dcat:theme <http://publications.europa.eu/resource/authority/data-theme/' + theme + '> . ' +
    'FILTER(lang(?title) = "en") } LIMIT 500';
  const url = 'https://data.europa.eu/sparql?query=' + encodeURIComponent(query) +
    '&format=application%2Fsparql-results%2Bjson';
  let response;
  for (let attempt=0; attempt<4; attempt++) {
    response = await fetch(url,{headers:{Accept:'application/sparql-results+json'},signal:AbortSignal.timeout(120000)});
    if (response.status !== 429 && response.status < 500) break;
    await new Promise(resolve => setTimeout(resolve,3000 * 2**attempt));
  }
  if (!response.ok) throw Error('European data portal ' + theme + ': HTTP ' + response.status);
  const data = await response.json();
  if (!Array.isArray(data.results?.bindings)) throw Error('Invalid SPARQL response: ' + theme);
  let added = 0;
  for (const binding of data.results.bindings) {
    const record = euDataRecord(binding,theme);
    if (record && !records.has(record.id)) { records.set(record.id,record); added++; }
  }
  checks.push({theme,rows:data.results.bindings.length,added});
  await new Promise(resolve => setTimeout(resolve,1000));
}
if (records.size < 1000) throw Error('Unexpectedly small European data catalog');
const entries = [...records.values()].sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/eu-data.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),limitPerTheme:500,indexed:entries.length,checks},null,2)+'\n');
console.log('Indexed ' + entries.length + ' European dataset records.');
