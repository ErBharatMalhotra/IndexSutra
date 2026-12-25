import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { zipCsv } from '../src/zip-entry.js';
import { geoNamesRecord } from '../src/geonames.js';
const manifestPath=join(root,'data/geonames-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('GeoNames is within its weekly refresh window.'); process.exit(0);
}
const base='https://download.geonames.org/export/dump/';
const [citiesResponse,countriesResponse]=await Promise.all([
  fetch(base+'cities15000.zip',{signal:AbortSignal.timeout(180000)}),
  fetch(base+'countryInfo.txt',{signal:AbortSignal.timeout(60000)})
]);
if (!citiesResponse.ok || !countriesResponse.ok) throw Error('GeoNames download failed');
const bytes=Buffer.from(await citiesResponse.arrayBuffer()), countryText=await countriesResponse.text();
const countries=new Map(countryText.split(/\r?\n/).filter(line => line && !line.startsWith('#'))
  .map(line => { const f=line.split('\t'); return [f[0],f[4]]; }));
const entries=zipCsv(bytes,'cities15000.txt').split(/\r?\n/).filter(Boolean)
  .map(line => geoNamesRecord(line,countries)).filter(Boolean).sort((a,b) => a.id.localeCompare(b.id));
if (entries.length < 30000 || new Set(entries.map(e => e.id)).size !== entries.length) throw Error('Incomplete GeoNames catalog');
await writeFile(join(root,'data/indexes/geonames.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:entries.length,
  source:base+'cities15000.zip',sha256:createHash('sha256').update(bytes).digest('hex'),
  license:'CC BY 4.0'},null,2)+'\n');
console.log('Indexed ' + entries.length + ' GeoNames populated places.');
