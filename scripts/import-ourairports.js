import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { catalogRows } from '../src/gutenberg.js';
import { airportRecord } from '../src/ourairports.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/ourairports-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('OurAirports is within its weekly refresh window.'); process.exit(0);
}
async function get(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(180000)});
  if (!response.ok) throw Error('HTTP '+response.status+' '+url);
  return response;
}
const repo='https://api.github.com/repos/davidmegginson/ourairports-data/commits/main';
const revision=(await (await get(repo)).json()).sha;
if (!/^[a-f0-9]{40}$/.test(revision || '')) throw Error('Invalid OurAirports revision');
if (previous.revision===revision && process.argv.includes('--refresh')) {
  previous.checkedAt=new Date().toISOString();
  await writeFile(manifestPath,JSON.stringify(previous,null,2)+'\n'); process.exit(0);
}
const base='https://raw.githubusercontent.com/davidmegginson/ourairports-data/'+revision+'/';
const hashes={};
async function csv(file) {
  const bytes=Buffer.from(await (await get(base+file)).arrayBuffer());
  hashes[file]=createHash('sha256').update(bytes).digest('hex');
  const rows=catalogRows(bytes.toString('utf8')), header=rows.next().value;
  return (function* () { for (const row of rows) yield Object.fromEntries(header.map((key,i) => [key,row[i] || ''])); })();
}
const countries=new Map();
for (const row of await csv('countries.csv')) countries.set(row.code,row.name);
const groups=new Map(), ids=new Set(), urls=new Set(); let scanned=0, skipped=0;
for (const row of await csv('airports.csv')) {
  scanned++;
  const record=airportRecord(row,countries);
  if (!record) { skipped++; continue; }
  if (ids.has(record.id) || urls.has(record.url.toLowerCase())) throw Error('Duplicate airport '+row.ident);
  ids.add(record.id); urls.add(record.url.toLowerCase());
  if (!groups.has(record.pack)) groups.set(record.pack,[]);
  groups.get(record.pack).push(record);
}
if (ids.size<50000 || groups.size!==7) throw Error('Incomplete OurAirports catalog');
const packs=[];
for (const [id,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  packs.push({id,file,domain:'transport',source:'ourairports',prefix:id+'-'});
}
await replaceSourcePacks('ourairports',packs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),revision,
  source:'https://ourairports.com/data/',license:'Public domain',hashes,scanned,indexed:ids.size,skipped,
  continents:Object.fromEntries([...groups].map(([id,rows]) => [id,rows.length]))},null,2)+'\n');
console.log('Indexed '+ids.size+' OurAirports records.');
