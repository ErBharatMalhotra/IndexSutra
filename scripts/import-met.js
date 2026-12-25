import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { root } from '../src/catalog.js';
import { catalogRows } from '../src/gutenberg.js';
import { metRecord, metRank } from '../src/met-collection.js';

const pointerUrl = 'https://raw.githubusercontent.com/metmuseum/openaccess/master/MetObjects.csv';
const csvUrl = 'https://media.githubusercontent.com/media/metmuseum/openaccess/master/MetObjects.csv';
const manifestPath = join(root,'data/met-manifest.json');
let previous = {};
try { previous = JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('Met catalog is within its weekly check window.'); process.exit(0);
}
const pointerResponse = await fetch(pointerUrl,{signal:AbortSignal.timeout(60000)});
if (!pointerResponse.ok) throw Error('Met pointer HTTP ' + pointerResponse.status);
const pointer = await pointerResponse.text();
const sha = pointer.match(/oid sha256:([a-f0-9]{64})/)?.[1];
if (!sha) throw Error('Expected a Met Git LFS pointer');
if (process.argv.includes('--refresh') && previous.sha256 === sha) {
  console.log('Met CSV unchanged.'); process.exit(0);
}
const cache = join(root,'.cache','MetObjects.csv');
await mkdir(join(root,'.cache'),{recursive:true});
if (!process.argv.some(a => a.startsWith('--file='))) {
  const response = await fetch(csvUrl,{signal:AbortSignal.timeout(600000)});
  if (!response.ok) throw Error('Met CSV HTTP ' + response.status);
  await pipeline(Readable.fromWeb(response.body),createWriteStream(cache));
}
const file = process.argv.find(a => a.startsWith('--file='))?.slice(7) || cache;
const hash = createHash('sha256');
for await (const chunk of createReadStream(file)) hash.update(chunk);
if (hash.digest('hex') !== sha) throw Error('Met CSV checksum mismatch');
const csv = await readFile(file,'utf8');
const rows = catalogRows(csv.replace(/^\uFEFF/,''));
const header = rows.next().value;
if (!header?.includes('Object ID') || !header.includes('Is Public Domain')) throw Error('Invalid Met CSV header');
const groups = new Map(), seen = new Set(), limit = 500;
for (const values of rows) {
  const row = Object.fromEntries(header.map((key,i) => [key,values[i] || '']));
  const record = metRecord(row);
  if (!record || seen.has(record.id)) continue;
  seen.add(record.id);
  const key = record.metSource.department || 'Unspecified';
  if (!groups.has(key)) groups.set(key,[]);
  const group = groups.get(key);
  group.push({record,rank:metRank(record.metSource.objectId)});
  if (group.length >= limit*2) { group.sort((a,b) => a.rank-b.rank); group.length = limit; }
}
const entries = [...groups.values()].flatMap(group => group.sort((a,b) => a.rank-b.rank).slice(0,limit).map(x => x.record))
  .sort((a,b) => a.id.localeCompare(b.id));
if (entries.length < 1000) throw Error('Unexpectedly small Met catalog');
await writeFile(join(root,'data/indexes/met-collection.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),sha256:sha,
  limitPerDepartment:limit,eligible:seen.size,indexed:entries.length,departments:groups.size},null,2)+'\n');
console.log('Indexed ' + entries.length + ' public-domain Met collection objects.');
