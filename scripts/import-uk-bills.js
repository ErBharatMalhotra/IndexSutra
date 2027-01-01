import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {UK_BILLS_API,ukBill} from '../src/uk-bills.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/uk-bills-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
async function page(skip){
 const url=new URL(UK_BILLS_API);url.search=new URLSearchParams({Skip:String(skip),Take:'100'});
 for(let i=0;i<5;i++){
  try{const r=await fetch(url,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}
  catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,2000*2**i));}
 }
}
const first=await page(0),rows=new Map();
if(!Number.isSafeInteger(first.totalResults) || !Number.isSafeInteger(first.itemsPerPage) || first.itemsPerPage<1)throw Error('Invalid bill pagination');
function collect(p){if(!Array.isArray(p.items))throw Error('Invalid bills page');for(const b of p.items){const row=ukBill(b);if(row)rows.set(row.id,row);}}
collect(first);
for(let offset=first.itemsPerPage;offset<first.totalResults;offset+=first.itemsPerPage){
 await new Promise(r=>setTimeout(r,300));collect(await page(offset));
}
if(rows.size<first.totalResults*0.95)throw Error('Incomplete UK bills '+rows.size+'/'+first.totalResults);
await mkdir(join(root,'data/indexes'),{recursive:true});
const file='uk-bills.json.gz',target=join(root,'data/indexes',file);
await writeFile(target+'.tmp',gzipSync(JSON.stringify([...rows.values()].sort((a,b)=>a.id.localeCompare(b.id)))));
await rename(target+'.tmp',target);
await replaceSourcePacks('ukbills',[{id:'uk-bills',file,domain:'law',source:'ukbills',prefix:'uk-bill-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.size,reported:first.totalResults,
 scope:'UK Parliament bill records. Bills may be withdrawn or defeated and are not necessarily law.'},null,2)+'\n');
console.log('Indexed '+rows.size+' UK Parliament bills.');
