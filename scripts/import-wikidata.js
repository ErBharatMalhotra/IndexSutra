import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl, DOMAINS } from '../src/catalog.js';
const read = async path => JSON.parse(await readFile(join(root,path),'utf8'));
const write = async (path,data) => writeFile(join(root,path),JSON.stringify(data,null,2)+'\n');
const classes = await read('data/wikidata-classes.json');
let snapshots = {};
try { snapshots = await read('data/wikidata-snapshots.json'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const refresh = process.argv.includes('--refresh'), day = Math.floor(Date.now()/86400000)%7;
const missingOnly = process.argv.includes('--missing');
const sleep = ms => new Promise(r => setTimeout(r,ms));
for (let i=0; i<classes.length; i++) {
  const c = classes[i];
  if (!/^Q[0-9]+$/.test(c.id)) throw Error('Invalid Wikidata class');
  if (missingOnly && snapshots[c.id]) continue;
  if (refresh && snapshots[c.id] && i%7 !== day) continue;
  const query = 'SELECT ?item ?label ?description ?website WHERE { '+
    '?item wdt:P31 wd:'+c.id+'; wdt:P856 ?website; rdfs:label ?label. '+
    'FILTER(LANG(?label)="en" && STRSTARTS(STR(?website),"https://")) '+
    'OPTIONAL { ?item schema:description ?description. FILTER(LANG(?description)="en") } '+
    '} ORDER BY ?item ?website LIMIT 500';
  const url = new URL('https://query.wikidata.org/sparql');
  url.searchParams.set('query',query); url.searchParams.set('format','json');
  let body;
  for (let attempt=0; attempt<3; attempt++) {
    let response;
    try {
      response = await fetch(url,{headers:{
        'User-Agent':'IndexSutra/0.1 (https://github.com/ErBharatMalhotra/IndexSutra)',
        Accept:'application/sparql-results+json'
      },signal:AbortSignal.timeout(65000)});
    } catch (error) {
      if (attempt === 2) throw error;
      await sleep(5000*(attempt+1)); continue;
    }
    if (response.ok) { body = await response.json(); break; }
    if (![429,500,502,503,504].includes(response.status) || attempt === 2) throw Error(c.id+': HTTP '+response.status);
    await sleep(Math.min(60000,Number(response.headers.get('retry-after') || 10)*1000));
  }
  if (!body?.results?.bindings) throw Error(c.id+': invalid response');
  const rows = body.results.bindings.map(b => ({
    id:b.item.value.split('/').at(-1),label:b.label.value,description:b.description?.value || '',
    website:b.website.value
  }));
  snapshots[c.id] = {checkedAt:new Date().toISOString().slice(0,10),rows};
  if (missingOnly) await write('data/wikidata-snapshots.json',snapshots);
  console.log(c.id+' '+c.label+': '+rows.length+' rows');
  await sleep(2200);
}
const existing = new Set((await loadCatalog({includeUnavailable:true,excludeIndexes:['wikidata.json',
  ...Object.keys(DOMAINS).map(d => 'papers-'+d+'.json')]})).map(e => canonicalUrl(e.url)));
const items = new Set(), records = [];
for (const c of classes) for (const row of snapshots[c.id]?.rows || []) {
  if (!/^Q[0-9]+$/.test(row.id) || items.has(row.id) || !row.label.trim()) continue;
  let url;
  try {
    const u = new URL(row.website);
    if (u.protocol !== 'https:' || u.username || u.password ||
      /(^|\.)(facebook\.com|instagram\.com|youtube\.com|wikipedia\.org|wikidata\.org|x\.com)$/i.test(u.hostname)) continue;
    url = canonicalUrl(u.href);
  } catch { continue; }
  if (existing.has(url)) continue;
  existing.add(url); items.add(row.id);
  records.push({id:'wikidata-'+row.id.toLowerCase(),type:'website',domain:c.domain,...(c.virtual ? {virtual:true} : {}),
    name:row.label.trim().slice(0,100),
    summary:(row.description || 'Official website of a '+c.label+'.').trim().slice(0,240),
    url,source:'https://www.wikidata.org/wiki/'+row.id,tags:[c.domain,'wikidata'],
    pricing:'unknown',reviewedAt:null,wikidataSource:{item:row.id,class:c.id,
      checkedAt:snapshots[c.id].checkedAt,license:'CC0-1.0'}});
}
if (records.length < 100) throw Error('Unexpectedly small Wikidata import');
await write('data/wikidata-snapshots.json',snapshots);
await write('data/indexes/wikidata.json',records);
console.log('Indexed '+records.length+' distinct Wikidata official websites');
