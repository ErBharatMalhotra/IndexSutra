import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { root, DOMAINS } from '../src/catalog.js';
import { worldBankDomain, worldBankCatalogRecord } from '../src/worldbank-catalog.js';
import { replaceSourcePacks } from '../src/pack-registry.js';

const path=join(root,'data/worldbank-catalog-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(path,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('World Bank catalog is within its weekly refresh window.'); process.exit(0);
}
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const old=registry.filter(p=>p.source==='worldbankcatalog');
const prior=new Map();
for (const pack of old) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file))));
  for (const row of rows) prior.set(row.worldBankCatalogSource.sourceId+'|'+row.worldBankCatalogSource.code,row.domain);
}
const existing=new Set(JSON.parse(await readFile(join(root,'data/indexes/worldbank.json'),'utf8'))
  .map(r=>r.worldBankSource.code.toUpperCase()));
const groups=new Map(), seen=new Set(), sourceCounts={};
let total=Infinity, fetched=0, skipped=0;
for (let page=1;fetched<total && page<=100;page++) {
  const url=new URL('https://api.worldbank.org/v2/indicator');
  url.search=new URLSearchParams({format:'json',per_page:'1000',page:String(page)});
  let response;
  for (let attempt=0;attempt<5;attempt++) {
    try { response=await fetch(url,{signal:AbortSignal.timeout(120000)}); }
    catch (error) { if (attempt===4) throw error; }
    if (response?.ok) break;
    if (response && ![429,500,502,503,504].includes(response.status)) throw Error('World Bank HTTP '+response.status);
    await new Promise(r=>setTimeout(r,2000*2**attempt));
  }
  if (!response?.ok) throw Error('World Bank HTTP '+response?.status);
  const [meta,items]=await response.json();
  if (!Number.isSafeInteger(Number(meta?.total)) || !Array.isArray(items) || !items.length)
    throw Error('Invalid World Bank page '+page);
  if (page===1) total=Number(meta.total);
  fetched+=items.length;
  for (const item of items) {
    const key=String(item.source?.id)+'|'+String(item.id);
    if (item.source?.id==='2' || existing.has(String(item.id).toUpperCase()) || seen.has(key)) { skipped++; continue; }
    const domain=prior.get(key) || worldBankDomain(item);
    const row=worldBankCatalogRecord(item,domain);
    if (!row || !Object.hasOwn(DOMAINS,domain)) { skipped++; continue; }
    seen.add(key);
    if (!groups.has(domain)) groups.set(domain,[]);
    groups.get(domain).push(row);
    sourceCounts[row.worldBankCatalogSource.sourceId]=(sourceCounts[row.worldBankCatalogSource.sourceId] || 0)+1;
  }
  await new Promise(r=>setTimeout(r,250));
}
if (fetched!==total || seen.size<5000 || groups.size<8) throw Error('Incomplete World Bank catalog: '+fetched+'/'+total);
const specs=[], domains={};
for (const [domain,rows] of groups) {
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const id='wbcat-'+domain, file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'worldbankcatalog',prefix:id+'-'});
  domains[domain]=rows.length;
}
await replaceSourcePacks('worldbankcatalog',specs);
for (const p of old) if (!specs.some(s=>s.file===p.file) && /^wbcat-[a-z0-9-]+\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),source:'https://api.worldbank.org/v2/indicator',
  reported:total,scanned:fetched,indexed:seen.size,skipped,domains,sources:sourceCounts,
  scope:'Source-specific indicators outside WDI; shared WDI codes excluded. Metadata only.'},null,2)+'\n');
console.log('Indexed '+seen.size+' World Bank source-specific indicators in '+groups.size+' domains.');
