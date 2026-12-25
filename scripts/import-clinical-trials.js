import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { clinicalTrial } from '../src/clinical-trials.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/clinical-trials-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<30*86400000) {
  console.log('ClinicalTrials.gov is within its monthly refresh window.'); process.exit(0);
}
const groups=new Map(), ids=new Set();
let token='', total=0, pages=0;
const sleep=ms => new Promise(resolve => setTimeout(resolve,ms));
do {
  const url=new URL('https://clinicaltrials.gov/api/v2/studies');
  for (const [key,value] of Object.entries({format:'json',pageSize:'1000',
    fields:'NCTId,BriefTitle,OverallStatus,StudyType,Condition,StartDate',
    ...(token ? {pageToken:token} : {countTotal:'true'})})) url.searchParams.set(key,value);
  let response;
  for (let attempt=0;attempt<5;attempt++) {
    try {
      response=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if (response.ok || (response.status !== 429 && response.status < 500)) break;
    } catch (error) { if (attempt === 4) throw error; }
    await sleep(3000*2**attempt);
  }
  if (!response?.ok) throw Error('ClinicalTrials.gov HTTP ' + response?.status);
  const body=await response.json();
  if (!Array.isArray(body.studies)) throw Error('Invalid ClinicalTrials.gov page');
  if (!pages) total=body.totalCount;
  if (!body.studies.length && body.nextPageToken) throw Error('Empty clinical studies page');
  for (const study of body.studies) {
    const row=clinicalTrial(study);
    if (!row || ids.has(row.id)) continue;
    ids.add(row.id);
    if (!groups.has(row.pack)) groups.set(row.pack,[]);
    groups.get(row.pack).push(row);
  }
  if (token && token === body.nextPageToken) throw Error('Repeated clinical studies page token');
  token=body.nextPageToken || ''; pages++;
  if (pages%50===0) console.log('Clinical studies: '+ids.size+' / '+total);
  if (token) await sleep(1100);
} while (token);
if (!Number.isSafeInteger(total) || ids.size < 100000 || ids.size < total*0.98)
  throw Error('Incomplete clinical studies snapshot: ' + ids.size + ' / ' + total);
const specs=[];
for (const [pack,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file=pack+'.json.gz', bucket=pack.slice('ctgov-'.length);
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:pack,file,domain:'health',source:'clinicaltrials',prefix:'ctgov-'+bucket+'-nct-'});
}
await replaceSourcePacks('clinicaltrials',specs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),reported:total,indexed:ids.size,
  pages,source:'https://clinicaltrials.gov/api/v2/studies',
  scope:'Registration metadata only. Study status and results are not evidence of treatment efficacy.',
  terms:'https://clinicaltrials.gov/about-site/terms-conditions'},null,2)+'\n');
console.log('Indexed '+ids.size+' clinical study registrations.');
