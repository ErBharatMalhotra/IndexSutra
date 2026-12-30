import {readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {usgsPublication,usgsDomain} from '../src/usgs-publications.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/usgs-reports-manifest.json');let old={};
try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh')&&old.checkedAt&&Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const rows=new Map();
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
for(const pack of registry.filter(p=>p.source==='usgsreports'))
 for(const row of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file)))))rows.set(row.id,row);
const currentYear=new Date().getUTCFullYear();
for(let start=1880;start<=currentYear;start+=5){
 const end=Math.min(start+4,currentYear);let received=0,expected;
 for(let page=1;;page++){
 const url=new URL('https://pubs.usgs.gov/pubs-services/publication/');
 url.search=new URLSearchParams({page_size:'1000',page_number:String(page),typeName:'Report',startYear:String(start),endYear:String(end)});
 const r=await fetch(url,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('USGS HTTP '+r.status);
 const body=await r.json();const count=Number(body.recordCount);
 if(!Array.isArray(body.records)||!Number.isSafeInteger(count)||expected!=null&&count!==expected)throw Error('USGS count changed');
 expected=count;received+=body.records.length;
 for(const item of body.records){const row=usgsPublication(item);if(row)rows.set(row.id,row);}
 if(received>=expected)break;
 if(!body.records.length)throw Error('Incomplete USGS page');
 await new Promise(r=>setTimeout(r,1000));
 }
}
if(rows.size<500)throw Error('Incomplete USGS snapshot');
const groups=new Map();
for(const row of rows.values()){
 const domain=usgsDomain(row.name);row.domain=domain;row.pack='usgs-reports-'+domain;
 if(!groups.has(domain))groups.set(domain,[]);groups.get(domain).push(row);
}
const specs=[];
for(const [domain,items] of groups){
 const id='usgs-reports-'+domain,file=id+'.json.gz';
 items.sort((a,b)=>a.id.localeCompare(b.id));
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain,source:'usgsreports',prefix:'usgs-report-',resourceIds:items.map(r=>r.id)});
}
await replaceSourcePacks('usgsreports',specs);
await rm(join(root,'data/indexes/usgs-reports.json.gz'),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.size,scope:'USGS numbered reports from 1880 onward plus retained discoveries. Metadata only.'},null,2)+'\n');
console.log('Indexed '+rows.size+' USGS reports.');
