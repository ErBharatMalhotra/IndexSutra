import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { catalogRows } from '../src/gutenberg.js';
import { glottologRecord } from '../src/glottolog.js';
const manifestPath=join(root,'data/glottolog-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('Glottolog is within its weekly check window.'); process.exit(0);
}
const headers={Accept:'application/vnd.github+json','User-Agent':'IndexSutra'};
if (process.env.GITHUB_TOKEN) headers.Authorization='Bearer ' + process.env.GITHUB_TOKEN;
const commit=await fetch('https://api.github.com/repos/glottolog/glottolog-cldf/commits/master',
  {headers,signal:AbortSignal.timeout(60000)});
if (!commit.ok) throw Error('Glottolog revision HTTP ' + commit.status);
const revision=(await commit.json()).sha;
if (!/^[a-f0-9]{40}$/.test(revision || '')) throw Error('Invalid Glottolog revision');
if (process.argv.includes('--refresh') && previous.revision === revision) {
  console.log('Glottolog revision unchanged.'); process.exit(0);
}
const response=await fetch('https://raw.githubusercontent.com/glottolog/glottolog-cldf/' + revision + '/cldf/languages.csv',
  {signal:AbortSignal.timeout(60000)});
if (!response.ok) throw Error('Glottolog CSV HTTP ' + response.status);
const csv=await response.text(), rows=catalogRows(csv.replace(/^\uFEFF/,''));
const header=rows.next().value;
if (!['Glottocode','Level','Name'].every(k => header?.includes(k))) throw Error('Invalid Glottolog header');
const data=Array.from(rows,row => Object.fromEntries(header.map((k,i) => [k,row[i] || ''])));
const names=new Map(data.map(row => [row.ID,row.Name]));
const records=data.map(row => glottologRecord(row,names,revision)).filter(Boolean);
if (records.length < 7000 || new Set(records.map(r => r.id)).size !== records.length)
  throw Error('Unexpected Glottolog language catalog');
records.sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/glottolog.json'),JSON.stringify(records,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),revision,
  sha256:createHash('sha256').update(csv).digest('hex'),indexed:records.length,
  license:'CC BY 4.0',citation:'Hammarström, Forkel, Haspelmath & Bank. Glottolog. Max Planck Institute for Evolutionary Anthropology.'},null,2)+'\n');
console.log('Indexed ' + records.length + ' Glottolog languages.');
