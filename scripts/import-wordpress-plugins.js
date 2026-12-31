import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {WORDPRESS_API,wordpressPlugin} from '../src/wordpress-plugins.js';
import {replaceSourcePacks} from '../src/pack-registry.js';

const path=join(root,'data/wordpress-plugins-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
const cache=join(root,'.cache','wordpress-pages');await mkdir(cache,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function page(n){
 const file=join(cache,'updated-'+n+'.json');
 try{const cached=JSON.parse(await readFile(file,'utf8'));if(Date.now()-cached.fetched<6*3600000)return cached.data;}catch(e){if(e.code!=='ENOENT' && !(e instanceof SyntaxError))throw e;}
 const url=new URL(WORDPRESS_API);
 url.search=new URLSearchParams({action:'query_plugins','request[browse]':'updated','request[per_page]':'100','request[page]':String(n),
  'request[fields][sections]':'0','request[fields][description]':'0','request[fields][short_description]':'0',
  'request[fields][tags]':'1','request[fields][versions]':'0'});
 for(let attempt=0;attempt<6;attempt++){
  try{
   await sleep(800);
   const r=await fetch(url,{signal:AbortSignal.timeout(90000)});
   if(!r.ok)throw Error('WordPress HTTP '+r.status);
   const data=await r.json();if(!Array.isArray(data.plugins) || !data.info)throw Error('Invalid WordPress response');
   await writeFile(file,JSON.stringify({fetched:Date.now(),data}));return data;
  }catch(e){if(attempt===5)throw Error('WordPress page '+n+': '+e.message);await sleep(3000*2**attempt);}
 }
}
const first=await page(1),pages=first.info.pages,reported=first.info.results;
if(!Number.isInteger(pages) || pages<1 || pages>2000 || !Number.isInteger(reported))throw Error('Invalid WordPress pagination');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='wordpressplugins'),domains=new Map();
for(const p of previous){
 const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file))));
 for(const row of rows)domains.set(row.wordpressSource.slug,row.domain);
}
const groups=new Map(),seen=new Set();let rejected=0,duplicates=0;
function collect(data){
 for(const item of data.plugins){
  const slug=String(item.slug || '').toLowerCase();
  if(seen.has(slug)){duplicates++;continue;}seen.add(slug);
  const row=wordpressPlugin(item,domains.get(slug));if(!row){rejected++;continue;}
  if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
 }
}
collect(first);
let next=2;
await Promise.all(Array.from({length:2},async()=>{
 while(next<=pages){const n=next++;collect(await page(n));if(n%100===0)console.log('WordPress page '+n+'/'+pages);}
}));
// The live directory changes between cached pages. Track observed coverage explicitly.
if(seen.size<reported*0.90)throw Error('Incomplete WordPress listing '+seen.size+'/'+reported);
await mkdir(join(root,'data/indexes'),{recursive:true});
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:rows[0].domain,source:'wordpressplugins',prefix:id+'-'});
}
await replaceSourcePacks('wordpressplugins',specs);
for(const p of previous)if(!groups.has(p.id) && /^wordpress-plugins-[a-z]+-[a-f0-9]\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
const indexed=[...groups.values()].reduce((n,rows)=>n+rows.length,0);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),source:WORDPRESS_API,reported,pages,indexed,rejected,duplicates,
 scope:'WordPress.org paginated observations, deduplicated by slug. Live cached pages may overlap, so this is not a complete directory mirror. Classification uses declared tags; existing domains are retained to preserve IDs. Listing does not certify safety.'},null,2)+'\n');
console.log('Indexed '+indexed+' WordPress plugins.');
