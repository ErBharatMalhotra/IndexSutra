import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { BACKBONE, gbifSpecies } from '../src/gbif.js';
const manifestPath=join(root,'data/gbif-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<30*86400000) {
  console.log('GBIF is within its monthly refresh window.'); process.exit(0);
}
// Sample named clades to avoid expensive deep offsets. Not a complete taxonomy.
const clades=['Mammalia','Aves','Reptilia','Amphibia','Actinopterygii','Insecta','Arachnida',
  'Gastropoda','Anthozoa','Magnoliopsida','Liliopsida','Pinopsida','Polypodiopsida','Bryopsida',
  'Agaricomycetes','Ascomycota','Basidiomycota','Cyanobacteria','Proteobacteria','Euryarchaeota',
  'Ciliophora','Bacillariophyta','Dinoflagellata','Chlorophyta',
  'Carnivora','Primates','Chiroptera','Lepidoptera','Coleoptera','Hymenoptera','Diptera','Odonata',
  'Anura','Squamata','Rosaceae','Fabaceae','Asteraceae','Orchidaceae','Poaceae','Solanaceae',
  'Lamiaceae','Arecaceae','Brassicaceae','Fagaceae','Ericaceae','Amanitaceae','Polyporaceae',
  'Russulaceae','Boletaceae','Bacillus','Escherichia','Streptomyces'];
const records=new Map(), windows=[];
async function get(url) {
  for (let attempt=0; attempt<4; attempt++) {
    try {
      const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
      if (response.ok) return await response.json();
      if (response.status !== 429 && response.status<500) throw Error('GBIF HTTP ' + response.status);
    } catch (error) { if (attempt===3) throw error; }
    await new Promise(r => setTimeout(r,2000*2**attempt));
  }
  throw Error('GBIF retry limit reached');
}
for (const clade of clades) {
  const matchUrl=new URL('https://api.gbif.org/v1/species/match');
  matchUrl.searchParams.set('name',clade); matchUrl.searchParams.set('strict','true');
  const match=await get(matchUrl);
  if (match.matchType !== 'EXACT' || !match.usageKey) {
    windows.push({clade,skipped:'No exact match'}); continue;
  }
  const url=new URL('https://api.gbif.org/v1/species/search');
  for (const [k,v] of Object.entries({datasetKey:BACKBONE,rank:'SPECIES',status:'ACCEPTED',
    highertaxonKey:match.usageKey,limit:1000})) url.searchParams.set(k,v);
  const data=await get(url);
  if (!Array.isArray(data.results)) throw Error('Invalid GBIF page');
  for (const row of data.results) {
    const record=gbifSpecies(row);
    if (record) records.set(record.id,record);
  }
  windows.push({clade,key:match.usageKey,returned:data.results.length,reportedCount:data.count});
  console.log(clade + ': ' + data.results.length);
  await new Promise(r => setTimeout(r,300));
}
if (records.size<15000) throw Error('Incomplete GBIF sample: ' + records.size);
const rows=[...records.values()].sort((a,b) => a.id.localeCompare(b.id));
const raw=JSON.stringify(rows);
await writeFile(join(root,'data/indexes/gbif-species.json.gz'),gzipSync(raw));
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.length,
  dataset:BACKBONE,license:'CC BY 4.0',attribution:'GBIF Secretariat, GBIF Backbone Taxonomy',
  doi:'10.15468/39omei',scope:'Sample of accepted species from named clades, first API page per clade; not a complete backbone',
  sha256:createHash('sha256').update(raw).digest('hex'),windows},null,2)+'\n');
console.log('Indexed ' + rows.length + ' accepted GBIF species.');
