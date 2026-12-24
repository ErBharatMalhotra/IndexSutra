import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, DOMAINS, loadCatalog, canonicalUrl } from '../src/catalog.js';
import { catalogRows, bookDomain } from '../src/gutenberg.js';

const feed = 'https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv';
const arg = process.argv.find(a => a.startsWith('--file='));
const refresh = process.argv.includes('--refresh');
let manifest = {};
try { manifest = JSON.parse(await readFile(join(root,'data/gutenberg-manifest.json'),'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
// The CSV is updated weekly. Avoid repeated full downloads on daily runs.
if (refresh && manifest.checkedAt && Date.now()-Date.parse(manifest.checkedAt) < 7*86400000) {
  console.log('Gutenberg catalog is still within its weekly refresh window.');
  process.exit(0);
}
let csv;
if (arg) csv = await readFile(arg.slice(7),'utf8');
else {
  const response = await fetch(feed,{headers:{'User-Agent':'IndexSutra/0.1 (https://github.com/ErBharatMalhotra/IndexSutra)'},
    signal:AbortSignal.timeout(240000)});
  if (!response.ok) throw Error('Gutenberg catalog HTTP '+response.status);
  csv = await response.text();
}
const rows = catalogRows(csv.replace(/^\uFEFF/,''));
const header = rows.next().value;
const columns = Object.fromEntries(header.map((name,index) => [name,index]));
for (const key of ['Text#','Type','Issued','Title','Language','Authors','Bookshelves'])
  if (!(key in columns)) throw Error('Missing CSV column '+key);
const domains = Object.keys(DOMAINS);
const existing = new Set((await loadCatalog({includeUnavailable:true,
  excludeIndexes:domains.map(d => 'gutenberg-'+d+'.json')})).map(e => canonicalUrl(e.url)));
const grouped = Object.fromEntries(domains.map(d => [d,[]]));
const descriptions = new Set(), ids = new Set();
const clean = s => String(s || '').replace(/\s+/g,' ').trim();
let examined = 0, duplicates = 0;
for (const row of rows) {
  const value = name => clean(row[columns[name]]);
  const id = value('Text#'), title = value('Title'), language = value('Language'), authors = value('Authors');
  if (value('Type') !== 'Text' || !/^\d+$/.test(id) || !title || !language || ids.has(id)) continue;
  examined++; ids.add(id);
  const url = 'https://www.gutenberg.org/ebooks/'+id;
  const key = JSON.stringify([title.toLowerCase(),authors.toLowerCase(),language.toLowerCase()]);
  if (existing.has(canonicalUrl(url)) || descriptions.has(key)) { duplicates++; continue; }
  descriptions.add(key);
  const domain = bookDomain(value('Bookshelves'));
  const issued = value('Issued');
  const record = {id:'gutenberg-'+id,type:'book',domain,name:title.slice(0,500),
    summary:('Project Gutenberg ebook'+(authors ? ' · '+authors : '')+' · '+language).slice(0,240),
    url,source:url,tags:[domain,'book','project-gutenberg'],pricing:'unknown',reviewedAt:null,
    gutenbergSource:{id:Number(id),language,authors:authors.slice(0,300),issued:/^\d{4}-\d{2}-\d{2}$/.test(issued) ? issued : null}};
  grouped[domain].push(record);
}
const count = Object.values(grouped).reduce((n,group) => n+group.length,0);
if (count < 10000) throw Error('Unexpectedly small Gutenberg catalog: '+count);
for (const [domain,records] of Object.entries(grouped)) {
  records.sort((a,b) => a.gutenbergSource.id-b.gutenbergSource.id);
  await writeFile(join(root,'data/indexes/gutenberg-'+domain+'.json'),JSON.stringify(records,null,2)+'\n');
}
await writeFile(join(root,'data/gutenberg-manifest.json'),JSON.stringify({feed,checkedAt:new Date().toISOString().slice(0,10),
  examined,duplicates,indexed:count,domains:Object.fromEntries(Object.entries(grouped).map(([d,g]) => [d,g.length]))},null,2)+'\n');
console.log('Indexed '+count+' Gutenberg text catalog records; '+duplicates+' duplicates excluded.');
