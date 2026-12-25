import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, DOMAINS } from '../src/catalog.js';
import { openLibraryRecord } from '../src/openlibrary.js';

const manifestPath = join(root,'data/openlibrary-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('Open Library catalog is within its weekly refresh window.');
  process.exit(0);
}
const subjects = JSON.parse(await readFile(join(root,'data/openlibrary-subjects.json'),'utf8'));
for (const domain of Object.keys(DOMAINS)) {
  if (!subjects[domain]?.length || !subjects[domain].every(s => /^[a-z_]+$/.test(s)))
    throw Error('Invalid subject configuration for ' + domain);
}
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const records = new Map(), checks = [];
let lastRequest = 0;
for (const [domain,topics] of Object.entries(subjects)) for (const subject of topics) {
  const url = 'https://openlibrary.org/subjects/' + subject + '.json?limit=50';
  let response;
  for (let attempt=0; attempt<4; attempt++) {
    await sleep(Math.max(0,1200-(Date.now()-lastRequest)));
    lastRequest = Date.now();
    response = await fetch(url,{headers:{'User-Agent':'IndexSutra/0.1 (https://github.com/ErBharatMalhotra/IndexSutra/issues)'},signal:AbortSignal.timeout(45000)});
    if (response.status !== 429 && response.status < 500) break;
    await sleep(Math.min(60000,Math.max(2000 * 2**attempt,Number(response.headers.get('retry-after') || 0)*1000)));
  }
  // Unknown subject slugs can return 404. Preserve the rest of the catalog.
  if (response.status === 404) { checks.push({subject,status:404,count:0}); continue; }
  if (!response.ok) throw Error('Open Library ' + subject + ': HTTP ' + response.status);
  const data = await response.json();
  if (!Array.isArray(data.works)) throw Error('Invalid Open Library response: ' + subject);
  let count = 0;
  for (const work of data.works) {
    const record = openLibraryRecord(work,domain,subject);
    if (record && !records.has(record.id)) { records.set(record.id,record); count++; }
  }
  checks.push({subject,status:200,count});
}
if (records.size < 500) throw Error('Unexpectedly small Open Library catalog');
const entries = [...records.values()].sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/openlibrary.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),limitPerSubject:50,indexed:entries.length,checks},null,2)+'\n');
console.log('Indexed ' + entries.length + ' Open Library works.');
