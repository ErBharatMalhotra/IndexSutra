import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { openAlexJournal } from '../src/openalex-journal.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/doaj-journals-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Journal snapshot is within its weekly refresh window.'); process.exit(0);
}
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const oldPacks=registry.filter(p => p.source === 'doajjournals'), domains=new Map();
for (const pack of oldPacks) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file))));
  for (const row of rows) domains.set(row.openAlexJournalSource.id,pack.domain);
}
const cache=join(root,'.cache','doaj-journals');
await mkdir(cache,{recursive:true});
const sleep=ms => new Promise(resolve => setTimeout(resolve,ms));
const raw=[];
let reported=0;
for (const range of ['0','1-100','101-300','301-1000','>1000']) {
  let count=Infinity;
  const partition=[];
  for (let page=1;partition.length<count && page<=100;page++) {
    const url=new URL('https://api.openalex.org/sources');
    url.search=new URLSearchParams({filter:'type:journal,is_in_doaj:true,works_count:'+range,
      sort:'openalex_id:asc',per_page:'100',page:String(page),
      select:'id,display_name,type,issn_l,works_count,topics,is_in_doaj,is_oa,updated_date'});
    if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key',process.env.OPENALEX_API_KEY);
    let body;
    const file=join(cache,range.replace('>','gt')+'-'+page+'.json');
    if (process.argv.includes('--resume')) {
      try {
        const saved=JSON.parse(await readFile(file,'utf8'));
        if (Date.now()-saved.at<86400000) body=saved.body;
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if (!body) {
      let response;
      for (let attempt=0;attempt<5;attempt++) {
        try { response=await fetch(url,{signal:AbortSignal.timeout(90000)}); }
        catch (error) { if (attempt===4) throw error; await sleep(3000*2**attempt); continue; }
        if (response.ok || ![429,500,502,503,504].includes(response.status)) break;
        await sleep(Math.min(60000,Math.max(Number(response.headers.get('retry-after'))*1000 || 0,3000*2**attempt)));
      }
      if (!response?.ok) throw Error('Journal import '+range+' page '+page+' HTTP '+response?.status);
      body=await response.json();
      await writeFile(file,JSON.stringify({at:Date.now(),body}));
      await sleep(250);
    }
    if (!Array.isArray(body.results) || !body.results.length || !Number.isSafeInteger(body.meta?.count))
      throw Error('Invalid journal page');
    if (page===1) count=body.meta.count;
    partition.push(...body.results);
  }
  const unique=new Set(partition.map(r => r.id));
  if (unique.size<count*0.995 || count>=10000) throw Error('Incomplete journal partition '+range);
  reported+=count; raw.push(...partition);
  console.log('Journal partition '+range+': '+unique.size+' / '+count);
}
if (reported<20000) throw Error('Unexpected journal total');
const seenIds=new Set(), seenIssn=new Set(), groups=new Map();
for (const item of raw.sort((a,b) => b.works_count-a.works_count || String(a.id).localeCompare(String(b.id)))) {
  const upstream=String(item.id || '').split('/').at(-1);
  const row=openAlexJournal(item,domains.get(upstream));
  if (!row || seenIds.has(row.openAlexJournalSource.id) ||
      (row.openAlexJournalSource.issn && seenIssn.has(row.openAlexJournalSource.issn))) continue;
  seenIds.add(row.openAlexJournalSource.id);
  if (row.openAlexJournalSource.issn) seenIssn.add(row.openAlexJournalSource.issn);
  if (!groups.has(row.domain)) groups.set(row.domain,[]);
  groups.get(row.domain).push(row);
}
if (seenIds.size<18000 || groups.size<15) throw Error('Unexpectedly small journal snapshot');
const specs=[];
for (const [domain,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file='doajjournal-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:'doajjournal-'+domain,file,domain,source:'doajjournals',prefix:'doajjournal-'+domain+'-'});
}
await replaceSourcePacks('doajjournals',specs);
for (const pack of oldPacks) {
  if (!specs.some(p => p.file === pack.file) && /^doajjournal-[a-z0-9-]+\.json\.gz$/.test(pack.file))
    await rm(join(root,'data/indexes',pack.file),{force:true});
}
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),reported,indexed:seenIds.size,
  source:'https://api.openalex.org/sources',metadataLicense:'CC0',
  scope:'OpenAlex sources marked is_in_doaj and journal; deduplicated by OpenAlex ID and ISSN-L. Domain inferred from leading topic, or general when unavailable.',
  domains:Object.fromEntries([...groups].map(([d,r]) => [d,r.length]))},null,2)+'\n');
console.log('Indexed '+seenIds.size+' journals across '+groups.size+' domains.');
