import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {usgsPublication} from '../src/usgs-publications.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/usgs-reports-manifest.json');let old={};
try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh')&&old.checkedAt&&Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const rows=new Map();
for(let page=1;page<=20;page++){
 const url=new URL('https://pubs.usgs.gov/pubs-services/publication/');
 url.search=new URLSearchParams({page_size:'100',page_number:String(page),typeName:'Report'});
 const r=await fetch(url,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('USGS HTTP '+r.status);
 const body=await r.json();if(!Array.isArray(body.records)||!body.records.length)throw Error('Incomplete USGS page');
 for(const item of body.records){const row=usgsPublication(item);if(row)rows.set(row.id,row);}
 await new Promise(r=>setTimeout(r,700));
}
if(rows.size<500)throw Error('Incomplete USGS snapshot');
await writeFile(join(root,'data/indexes/usgs-reports.json.gz'),gzipSync(JSON.stringify([...rows.values()].sort((a,b)=>a.id.localeCompare(b.id)))));
await replaceSourcePacks('usgsreports',[{id:'usgs-reports',file:'usgs-reports.json.gz',domain:'geology',source:'usgsreports',prefix:'usgs-report-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.size,scope:'First 2000 report results, restricted to USGS numbered series. Metadata only.'},null,2)+'\n');
console.log('Indexed '+rows.size+' USGS reports.');
