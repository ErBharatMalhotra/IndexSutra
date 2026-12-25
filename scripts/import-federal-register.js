import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { FEDERAL_AGENCIES, federalRegisterRecord } from '../src/federal-register.js';
const manifestPath = join(root,'data/federal-register-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('Federal Register catalog is within its weekly refresh window.');
  process.exit(0);
}
const records = new Map(), checks = [];
for (const agency of Object.keys(FEDERAL_AGENCIES)) {
  const url = 'https://www.federalregister.gov/api/v1/documents.json?per_page=150' +
    '&conditions%5Btype%5D%5B%5D=RULE&conditions%5Btype%5D%5B%5D=PRORULE' +
    '&conditions%5Bagencies%5D%5B%5D=' + agency;
  let response;
  for (let attempt=0; attempt<4; attempt++) {
    response = await fetch(url,{signal:AbortSignal.timeout(60000)});
    if (response.status !== 429 && response.status < 500) break;
    await new Promise(resolve => setTimeout(resolve,3000 * 2**attempt));
  }
  if (!response.ok) throw Error('Federal Register ' + agency + ': HTTP ' + response.status);
  const data = await response.json();
  if (!Array.isArray(data.results)) throw Error('Invalid Federal Register response: ' + agency);
  let added = 0;
  for (const doc of data.results) {
    const record = federalRegisterRecord(doc,agency);
    if (record && !records.has(record.id)) { records.set(record.id,record); added++; }
  }
  checks.push({agency,rows:data.results.length,added});
  await new Promise(resolve => setTimeout(resolve,1200));
}
if (records.size < 500) throw Error('Unexpectedly small Federal Register catalog');
const entries = [...records.values()].sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/federal-register.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),limitPerAgency:150,indexed:entries.length,checks},null,2)+'\n');
console.log('Indexed ' + entries.length + ' Federal Register rules and proposed rules.');
