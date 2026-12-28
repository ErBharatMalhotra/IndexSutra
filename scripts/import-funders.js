import{readFile,writeFile,rm}from'node:fs/promises';
import{join}from'node:path';import{gzipSync}from'node:zlib';
import{root}from'../src/catalog.js';import{funderRecord}from'../src/funders.js';
import{replaceSourcePacks}from'../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8')),path=join(root,'data/funders-manifest.json');
let prior={};try{prior=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && prior.checkedAt && Date.now()-Date.parse(prior.checkedAt)<30*86400000)process.exit(0);
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='funders');
const groups=new Map(),ids=new Set();let total;
for(let offset=0;offset<(total || 1);offset+=1000){
 const url='https://api.crossref.org/funders?rows=1000&offset='+offset;
 let response;
 for(let n=0;n<5;n++){
  response=await fetch(url,{headers:{'User-Agent':'IndexSutra/1.0 (https://github.com/ErBharatMalhotra/IndexSutra)'},signal:AbortSignal.timeout(90000)});
  if(response.ok)break;
  if(![429,500,502,503,504].includes(response.status))throw Error('Crossref '+response.status);
  await new Promise(r=>setTimeout(r,Math.max(5000*2**n,Number(response.headers.get('retry-after'))*1000 || 0)));
 }
 if(!response?.ok)throw Error('Crossref unavailable');
 const body=await response.json();total=body.message?.['total-results'];
 const items=body.message?.items;if(!Number.isSafeInteger(total)||!Array.isArray(items)||!items.length)throw Error('Incomplete funder page');
 for(const x of items){const r=funderRecord(x);if(!r||ids.has(r.url))continue;
  ids.add(r.url);if(!groups.has(r.pack))groups.set(r.pack,[]);groups.get(r.pack).push(r);}
 await new Promise(r=>setTimeout(r,500));
}
if(ids.size<30000)throw Error('Incomplete funder registry');
const specs=[];
for(const [id,rows] of groups){rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:'science',source:'funders',prefix:id+'-'});}
await replaceSourcePacks('funders',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^funder-science-[a-f0-9]\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),reported:total,indexed:ids.size,
 scope:'Crossref Open Funder Registry current entries with DOI identifiers; excludes superseded entries. CC0 metadata.',
 source:'https://www.crossref.org/documentation/funder-registry/accessing-the-funder-registry/'},null,2)+'\n');
console.log('Indexed '+ids.size+' funders.');

