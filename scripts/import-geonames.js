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
const [citiesResponse,countriesResponse,extraResponse]=await Promise.all([
  fetch(base+'cities15000.zip',{signal:AbortSignal.timeout(180000)}),
  fetch(base+'countryInfo.txt',{signal:AbortSignal.timeout(60000)}),
  fetch(base+'cities5000.zip',{signal:AbortSignal.timeout(180000)})
]);
if (!citiesResponse.ok || !countriesResponse.ok || !extraResponse.ok) throw Error('GeoNames download failed');
const bytes=Buffer.from(await citiesResponse.arrayBuffer()), countryText=await countriesResponse.text();
const countries=new Map(countryText.split(/\r?\n/).filter(line => line && !line.startsWith('#'))
  .map(line => { const f=line.split('\t'); return [f[0],f[4]]; }));
const entries=zipCsv(bytes,'cities15000.txt').split(/\r?\n/).filter(Boolean)
  .map(line => geoNamesRecord(line,countries)).filter(Boolean).sort((a,b) => a.id.localeCompare(b.id));
if (entries.length < 30000 || new Set(entries.map(e => e.id)).size !== entries.length) throw Error('Incomplete GeoNames catalog');
const extraBytes=Buffer.from(await extraResponse.arrayBuffer());
const known=new Set(entries.map(e => e.id));
const extra=zipCsv(extraBytes,'cities5000.txt').split(/\r?\n/).filter(Boolean)
  .map(line => geoNamesRecord(line,countries)).filter(e => e && !known.has(e.id))
  .map(e => ({...e,virtual:true})).sort((a,b) => a.id.localeCompare(b.id));
if (extra.length < 20000 || new Set(extra.map(e => e.id)).size !== extra.length) throw Error('Incomplete GeoNames extension');
await writeFile(join(root,'data/indexes/geonames-extra.json'),JSON.stringify(extra,null,2)+'\n');
await writeFile(join(root,'data/indexes/geonames.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:entries.length,
  source:base+'cities15000.zip',sha256:createHash('sha256').update(bytes).digest('hex'),
  extension:{source:base+'cities5000.zip',indexed:extra.length,sha256:createHash('sha256').update(extraBytes).digest('hex')},
  license:'CC BY 4.0'},null,2)+'\n');
console.log('Indexed ' + (entries.length + extra.length) + ' GeoNames populated places.');
