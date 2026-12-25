import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { exoplanetRecord } from '../src/exoplanets.js';

const manifestPath = join(root,'data/exoplanets-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now() - Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('NASA Exoplanet Archive is within its weekly refresh window.');
  process.exit(0);
}
const query = 'select pl_name,hostname,discoverymethod,disc_year,pl_orbper,pl_rade,pl_bmasse,sy_dist from pscomppars';
const url = new URL('https://exoplanetarchive.ipac.caltech.edu/TAP/sync');
url.searchParams.set('query',query);
url.searchParams.set('format','json');
const response = await fetch(url,{signal:AbortSignal.timeout(180000)});
if (!response.ok) throw Error('NASA archive HTTP ' + response.status);
const raw = await response.text();
const rows = JSON.parse(raw);
if (!Array.isArray(rows)) throw Error('Invalid NASA archive response');
const records = rows.map(exoplanetRecord).filter(Boolean).sort((a,b) => a.id.localeCompare(b.id));
if (records.length < 5000 || new Set(records.map(e => e.id)).size !== records.length)
  throw Error('Incomplete or duplicate NASA archive records');
await writeFile(join(root,'data/indexes/nasa-exoplanets.json'),JSON.stringify(records,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:records.length,
  query,endpoint:'https://exoplanetarchive.ipac.caltech.edu/TAP/sync',
  sha256:createHash('sha256').update(raw).digest('hex'),
  documentation:'https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html'},null,2)+'\n');
console.log('Indexed ' + records.length + ' NASA confirmed exoplanets.');
