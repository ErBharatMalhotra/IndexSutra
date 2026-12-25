import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { canadaDataset } from '../src/canada-data.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/canada-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Canada catalog is within its weekly refresh window.'); process.exit(0);
}
const groups=new Map(), ids=new Set(), size=100;
let total=Infinity;
for (let start=0;start<total;start+=size) {
  const url=new URL('https://open.canada.ca/data/en/api/3/action/package_search');
  for (const [key,value] of Object.entries({rows:String(size),start:String(start),sort:'id asc',
    fq:'license_id:"ca-ogl-lgo" AND type:dataset'})) url.searchParams.set(key,value);
  let response;
  for (let attempt=0;attempt<4;attempt++) {
    try {
      response=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if (response.ok || (response.status !== 429 && response.status < 500)) break;
    } catch (error) { if (attempt === 3) throw error; }
    await new Promise(resolve => setTimeout(resolve,3000*2**attempt));
  }
  if (!response.ok) throw Error('Canada catalog HTTP '+response.status);
  const body=await response.json();
  if (!body.success || !Array.isArray(body.result?.results) || !Number.isSafeInteger(body.result.count))
    throw Error('Invalid Canada catalog page');
  if (!start) total=body.result.count;
  if (!body.result.results.length && start<total) throw Error('Empty Canada catalog page');
  for (const item of body.result.results) {
    const row=canadaDataset(item);
    if (!row || ids.has(row.id)) continue;
    ids.add(row.id);
    if (!groups.has(row.domain)) groups.set(row.domain,[]);
    groups.get(row.domain).push(row);
  }
  await new Promise(resolve => setTimeout(resolve,700));
}
if (ids.size<10000 || ids.size<total*0.95) throw Error('Incomplete Canada snapshot: '+ids.size+' / '+total);
const specs=[];
for (const [domain,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file='canada-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:'canada-'+domain,file,domain,source:'canada',prefix:'canada-'+domain+'-dataset-'});
}
await replaceSourcePacks('canada',specs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),reported:total,indexed:ids.size,
  source:'https://open.canada.ca/data/en/api/3/action/package_search',license:'Open Government Licence - Canada',
  scope:'Active public dataset metadata explicitly marked ca-ogl-lgo. Primary domain inferred from portal topics.',
  domains:Object.fromEntries([...groups].map(([domain,rows]) => [domain,rows.length]))},null,2)+'\n');
console.log('Indexed '+ids.size+' Canadian open datasets.');
