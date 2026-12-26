import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { gunzipSync } from 'node:zlib';
import { createUkRedirects } from '../src/uk-redirects.js';
import { root } from '../src/catalog.js';
import { ukDataset } from '../src/uk-data.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/uk-data-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('UK catalog is within its weekly refresh window.'); process.exit(0);
}
const groups=new Map(), ids=new Set(), size=100;
let fetched=0;
let total=Infinity;
for (let start=0;start<total;start+=size) {
  const url=new URL('https://ckan.publishing.service.gov.uk/api/3/action/package_search');
  for (const [key,value] of Object.entries({rows:String(size),start:String(start),sort:'id asc',
    fq:'license_id:(uk-ogl OR "OGL-UK-3.0") AND type:dataset'})) url.searchParams.set(key,value);
  let response;
  for (let attempt=0;attempt<4;attempt++) {
    try {
      response=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if (response.ok || (response.status !== 429 && response.status < 500)) break;
    } catch (error) { if (attempt === 3) throw error; }
    await new Promise(resolve => setTimeout(resolve,3000*2**attempt));
  }
  if (!response?.ok) throw Error('UK catalog HTTP '+response?.status);
  const body=await response.json();
  if (!body.success || !Array.isArray(body.result?.results) || !Number.isSafeInteger(body.result.count))
    throw Error('Invalid UK catalog page');
  if (!start) total=body.result.count;
  fetched+=body.result.results.length;
  if (!body.result.results.length && start<total) throw Error('Empty UK catalog page');
  for (const item of body.result.results) {
    const row=ukDataset(item);
    if (!row || ids.has(row.id)) continue;
    ids.add(row.id);
    if (!groups.has(row.domain)) groups.set(row.domain,[]);
    groups.get(row.domain).push(row);
  }
  await new Promise(resolve => setTimeout(resolve,700));
}
if (ids.size<10000 || fetched<total*0.99) throw Error('Incomplete UK snapshot: '+fetched+' / '+total);
const specs=[];
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previousRows=[];
for (const pack of registry.filter(p => p.source === 'ukdata')) {
  previousRows.push(...JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file)))));
}
const redirectPath=join(root,'data/ukdata-redirects.json');
let oldRedirects={};
try { oldRedirects=JSON.parse(await readFile(redirectPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const redirects=createUkRedirects(previousRows,[...groups.values()].flat(),oldRedirects);
for (const [domain,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file='ukdata-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:'ukdata-'+domain,file,domain,source:'ukdata',prefix:'ukdata-'+domain+'-dataset-'});
}
await replaceSourcePacks('ukdata',specs);
await writeFile(redirectPath,JSON.stringify(redirects,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),reported:total,indexed:ids.size,
  fetched,excluded:fetched-ids.size,source:'https://ckan.publishing.service.gov.uk/api/3/action/package_search',license:'UK-OGL',
  scope:'Active public datasets explicitly marked UK OGL. Domain inferred from title and primary theme.',
  domains:Object.fromEntries([...groups].map(([domain,rows]) => [domain,rows.length]))},null,2)+'\n');
console.log('Indexed '+ids.size+' UK open datasets.');
