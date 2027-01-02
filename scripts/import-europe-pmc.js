import {readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {existingDois} from '../src/openalex-works.js';
import {pmcQueries,europePmcArticle} from '../src/europe-pmc.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
import {assertSnapshotCount} from '../src/snapshot-guard.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/europe-pmc-manifest.json');
let old={domains:{}};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const registry=await read('data/pack-registry.json'),prior=registry.filter(p=>p.source==='europepmc');
const used=await existingDois(root,prior.map(p=>p.file)),specs=[],domains={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const [domain,terms] of Object.entries(pmcQueries)){
 const rows=[];let cursor='*',scanned=0;
 for(let page=0;page<30 && rows.length<1500;page++){
  const url=new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
  url.search=new URLSearchParams({query:'(LICENSE:CC-BY OR LICENSE:CC0) AND SRC:MED AND OPEN_ACCESS:Y AND TITLE_ABS:('+terms+')',
   format:'json',resultType:'core',pageSize:'100',cursorMark:cursor});
  let response;
  for(let attempt=0;attempt<5;attempt++){
   try{response=await fetch(url,{signal:AbortSignal.timeout(90000)});}catch(e){if(attempt===4)throw e;}
   if(response?.ok)break;
   if(response && ![429,500,502,503,504].includes(response.status))throw Error('Europe PMC HTTP '+response.status);
   await sleep(Math.min(30000,2000*2**attempt));
  }
  if(!response?.ok)throw Error('Europe PMC unavailable');
  const body=await response.json(),items=body.resultList?.result;
  if(!Array.isArray(items))throw Error('Invalid Europe PMC response');
  scanned+=items.length;
  for(const item of items){
   const row=europePmcArticle(item,domain);
   if(!row || used.has(row.europePmcSource.doi))continue;
   used.add(row.europePmcSource.doi);rows.push(row);
   if(rows.length===1500)break;
  }
  if(items.length<100 || !body.nextCursorMark || body.nextCursorMark===cursor)break;
  cursor=body.nextCursorMark;await sleep(400);
 }
 assertSnapshotCount('Europe PMC '+domain,rows.length,old.domains?.[domain]?.indexed,500);
 rows.sort((a,b)=>a.id.localeCompare(b.id));
 const id='epmc-'+domain,file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain,source:'europepmc',prefix:id+'-'});
 domains[domain]={indexed:rows.length,scanned};
 console.log(domain+': '+rows.length+' articles');
}
await replaceSourcePacks('europepmc',specs);
for(const p of prior)if(!specs.some(s=>s.file===p.file) && /^epmc-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:Object.values(domains).reduce((n,d)=>n+d.indexed,0),
 domains,source:'https://europepmc.org/',scope:'DOI-bearing open-access journal articles and reviews with explicit CC BY or CC0 metadata. Titles and citation metadata only.'},null,2)+'\n');
