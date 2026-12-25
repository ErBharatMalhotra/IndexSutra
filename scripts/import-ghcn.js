import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { ghcnInventory, ghcnStation } from '../src/ghcn.js';
const manifestPath=join(root,'data/ghcn-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('GHCN-Daily is within its weekly refresh window.'); process.exit(0);
}
const base='https://www.ncei.noaa.gov/pub/data/ghcn/daily/';
async function download(file) {
  const response=await fetch(base+file,{signal:AbortSignal.timeout(180000)});
  if (!response.ok) throw Error('NOAA ' + file + ' HTTP ' + response.status);
  return response.text();
}
const [stationText,inventoryText]=await Promise.all([download('ghcnd-stations.txt'),download('ghcnd-inventory.txt')]);
const inventory=ghcnInventory(inventoryText);
const records=stationText.split(/\r?\n/).map(line => ghcnStation(line,inventory.get(line.slice(0,11)))).filter(Boolean);
if (records.length<100000 || new Set(records.map(r => r.id)).size !== records.length) throw Error('Incomplete NOAA station catalog');
records.sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/noaa-ghcn.json.gz'),gzipSync(JSON.stringify(records)));
const digest=text => createHash('sha256').update(text).digest('hex');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:records.length,
  stations:base+'ghcnd-stations.txt',inventory:base+'ghcnd-inventory.txt',
  stationsSha256:digest(stationText),inventorySha256:digest(inventoryText),
  documentation:base+'readme.txt'},null,2)+'\n');
console.log('Indexed ' + records.length + ' NOAA GHCN-Daily stations with inventory evidence.');
