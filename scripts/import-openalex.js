import { readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { openAlexTopic } from '../src/openalex.js';
import { replaceSourcePacks } from '../src/pack-registry.js';

const manifestPath=join(root,'data/openalex-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('OpenAlex is within its weekly refresh window.'); process.exit(0);
}
const groups=new Map(), ids=new Set();
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const oldPacks=registry.filter(p => p.source === 'openalex');
const existingDomains=new Map();
for (const pack of oldPacks) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file))));
  for (const row of rows) existingDomains.set(row.openAlexSource.id,pack.domain);
}
let total=Infinity, fetched=0;
for (let page=1;fetched<total && page<=100;page++) {
  const url=new URL('https://api.openalex.org/topics');
  url.search=new URLSearchParams({per_page:'100',page:String(page),
    select:'id,display_name,subfield,field,domain,works_count,updated_date'});
  if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key',process.env.OPENALEX_API_KEY);
  let response;
  for (let attempt=0;attempt<5;attempt++) {
    response=await fetch(url,{signal:AbortSignal.timeout(90000)});
    if (response.ok || ![429,500,502,503,504].includes(response.status)) break;
    await new Promise(resolve => setTimeout(resolve,Math.min(60000,Math.max(
      Number(response.headers.get('retry-after'))*1000 || 0,3000*2**attempt))));
  }
  if (!response?.ok) throw Error('OpenAlex HTTP '+response?.status);
  const body=await response.json();
  if (!Array.isArray(body.results) || !body.results.length || !Number.isSafeInteger(body.meta?.count))
    throw Error('Invalid OpenAlex page');
  if (page===1) total=body.meta.count;
  fetched+=body.results.length;
  for (const item of body.results) {
    const upstreamId=String(item.id || '').split('/').at(-1);
    const row=openAlexTopic(item,existingDomains.get(upstreamId));
    if (!row || ids.has(row.id)) continue;
    ids.add(row.id);
    if (!groups.has(row.domain)) groups.set(row.domain,[]);
    groups.get(row.domain).push(row);
  }
  await new Promise(resolve => setTimeout(resolve,250));
}
if (fetched<total || ids.size<4000 || groups.size<20) throw Error('Incomplete OpenAlex snapshot');
// Refuse to publish a duplicate ID from another source.
for (const dir of ['data/resources','data/indexes']) {
  for (const file of await readdir(join(root,dir))) {
    if (file.startsWith('openalex-') || !/\.json(?:\.gz)?$/.test(file)) continue;
    const bytes=await readFile(join(root,dir,file));
    const parsed=JSON.parse(file.endsWith('.gz') ? gunzipSync(bytes) : bytes);
    for (const row of Array.isArray(parsed) ? parsed : [parsed])
      if (ids.has(row.id)) throw Error('Duplicate OpenAlex ID: '+row.id);
  }
}
const specs=[];
for (const [domain,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file='openalex-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:'openalex-'+domain,file,domain,source:'openalex',prefix:'openalex-'+domain+'-'});
}
await replaceSourcePacks('openalex',specs);
for (const pack of oldPacks) {
  if (!specs.some(p => p.file === pack.file) && /^openalex-[a-z0-9-]+\.json\.gz$/.test(pack.file))
    await rm(join(root,'data/indexes',pack.file),{force:true});
}
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),reported:total,
  indexed:ids.size,source:'https://api.openalex.org/topics',metadataLicense:'CC0',
  scope:'OpenAlex topic taxonomy; local domain mapping. Each listing retains its upstream topic ID.',
  domains:Object.fromEntries([...groups].map(([d,r]) => [d,r.length]))},null,2)+'\n');
console.log('Indexed '+ids.size+' OpenAlex topics across '+groups.size+' domains.');
