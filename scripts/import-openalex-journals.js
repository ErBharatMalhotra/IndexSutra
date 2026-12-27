import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { indexedJournal } from '../src/openalex-source-journal.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const path=join(root,'data/openalex-journals-manifest.json');
let previous={};
try { previous=await read(path); } catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Journal catalog is within its weekly refresh window.'); process.exit(0);
}
const registry=await read(join(root,'data/pack-registry.json'));
const old=registry.filter(p=>p.source==='openalexjournals'), prior=new Map(), ids=new Set(), issns=new Set();
for (const p of registry.filter(p=>['openalexjournals','doajjournals'].includes(p.source))) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file))));
  for (const r of rows) {
    if (p.source==='openalexjournals') prior.set(r.openAlexIndexJournalSource.id,r.domain);
    else {
      ids.add(r.openAlexJournalSource.id);
      if (r.openAlexJournalSource.issn) issns.add(r.openAlexJournalSource.issn);
    }
  }
}
const cache=join(root,'.cache','openalex-journals',new Date().toISOString().slice(0,10));
await mkdir(cache,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(filter,page,size) {
    const url=new URL('https://api.openalex.org/sources');
    url.search=new URLSearchParams({filter:'type:journal,is_in_doaj:false,'+filter,
      sort:'openalex_id:asc',per_page:String(size),page:String(page),
      select:'id,display_name,type,issn_l,works_count,topics,is_in_doaj,is_oa,updated_date'});
    if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key',process.env.OPENALEX_API_KEY);
    let response;
    for (let attempt=0;attempt<6;attempt++) {
      try { response=await fetch(url,{signal:AbortSignal.timeout(120000)}); }
      catch (error) { if (attempt===5) throw error; await sleep(3000*2**attempt); continue; }
      if (response.ok || ![429,500,502,503,504].includes(response.status)) break;
      await sleep(Math.min(60000,Math.max(Number(response.headers.get('retry-after'))*1000 || 0,3000*2**attempt)));
    }
    if (!response?.ok) throw Error('OpenAlex journal '+filter+' page '+page+' HTTP '+response?.status);
    const raw=await response.json();
    if (!Array.isArray(raw.results) || !Number.isSafeInteger(raw.meta?.count)) throw Error('Invalid journal page');
    await sleep(300);
    return raw;
}
const rangeFilter=(lo,hi)=>'works_count:'+lo+'-'+hi;
async function partition(lo,hi) {
  const filter=rangeFilter(lo,hi), probe=await request(filter,1,1);
  if (probe.meta.count<9000) return [{lo,hi,count:probe.meta.count}];
  if (lo===hi) throw Error('OpenAlex partition exceeds page limit: '+lo);
  const mid=Math.floor((lo+hi)/2);
  return [...await partition(lo,mid),...await partition(mid+1,hi)];
}
const ranges=[];
for (const [lo,hi] of [[101,200],[201,500],[501,1000],[1001,2000],[2001,5000],
    [5001,10000],[10001,50000],[50001,100000],[100001,1000000000]])
  ranges.push(...await partition(lo,hi));
const groups=new Map(), seen=new Set(); let expected=0, scanned=0, page=0;
for (const range of ranges) {
  expected+=range.count;
  for (let n=1;n<=Math.ceil(range.count/200);n++) {
    page++;
    const file=join(cache,range.lo+'-'+range.hi+'-'+n+'.json.gz');
    let body;
    try { body=JSON.parse(gunzipSync(await readFile(file))); }
    catch (error) { if (error.code!=='ENOENT') throw error; }
    if (!body) {
      const raw=await request(rangeFilter(range.lo,range.hi),n,200);
      body={rows:raw.results.map(r=>indexedJournal(r,prior.get(String(r.id).split('/').at(-1)))).filter(Boolean),
        scanned:raw.results.length};
      await writeFile(file,gzipSync(JSON.stringify(body)));
    }
    if (!body.scanned || !Array.isArray(body.rows)) throw Error('Empty journal page '+page);
    scanned+=body.scanned;
    for (const row of body.rows) {
      const {id,issn}=row.openAlexIndexJournalSource;
      if (ids.has(id) || issns.has(issn) || seen.has(id)) continue;
      seen.add(id); issns.add(issn);
      if (!groups.has(row.domain)) groups.set(row.domain,[]);
      groups.get(row.domain).push(row);
    }
    if (page%50===0) console.log('Journal scan '+scanned+', accepted '+seen.size);
  }
}
if (scanned<expected*0.995 || seen.size<20000 || groups.size<15)
  throw Error('Incomplete journal snapshot: '+scanned+'/'+expected+', accepted '+seen.size);
const specs=[],domains={};
for (const [domain,rows] of groups) {
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const id='oajournal-'+domain,file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'openalexjournals',prefix:id+'-'}); domains[domain]=rows.length;
}
await replaceSourcePacks('openalexjournals',specs);
for (const p of old) if (!specs.some(s=>s.file===p.file) && /^oajournal-[a-z0-9-]+\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),reported:expected,scanned,
  indexed:seen.size,domains,source:'https://api.openalex.org/sources',metadataLicense:'CC0',
  scope:'Journals with more than 100 works, a valid ISSN-L and topic metadata, not flagged DOAJ by OpenAlex. Inclusion is not a quality endorsement.'},null,2)+'\n');
console.log('Indexed '+seen.size+' additional journals in '+groups.size+' domains.');
