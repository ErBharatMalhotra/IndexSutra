import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {wordpressTheme} from '../src/wordpress-themes.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/wordpress-themes-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
async function page(n){
 const url=new URL('https://api.wordpress.org/themes/info/1.2/');
 url.search=new URLSearchParams({action:'query_themes','request[browse]':'updated','request[per_page]':'100',
  'request[page]':String(n),'request[fields][description]':'0','request[fields][sections]':'0'});
 for(let i=0;i<5;i++){
  try{await new Promise(r=>setTimeout(r,800));const res=await fetch(url,{signal:AbortSignal.timeout(90000)});
   if(!res.ok)throw Error('HTTP '+res.status);return await res.json();
  }catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,3000*2**i));}
 }
}
const first=await page(1),pages=first.info?.pages,reported=first.info?.results;
if(!Number.isInteger(pages) || pages<1 || pages>1000)throw Error('Invalid theme pagination');
const groups=new Map(),ids=new Set();
function collect(data){
 if(!Array.isArray(data.themes))throw Error('Invalid themes response');
 for(const item of data.themes){const row=wordpressTheme(item);if(!row || ids.has(row.id))continue;
  ids.add(row.id);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);}
}
collect(first);
for(let n=2;n<=pages;n++)collect(await page(n));
if(ids.size<reported*0.85)throw Error('Incomplete theme directory '+ids.size+'/'+reported);
await mkdir(join(root,'data/indexes'),{recursive:true});
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='wordpressthemes'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'design',source:'wordpressthemes',prefix:id+'-'});
}
await replaceSourcePacks('wordpressthemes',specs);
for(const p of previous)if(!groups.has(p.id) && /^wordpress-themes-[a-f0-9]\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,reported,pages,
 scope:'WordPress.org theme directory, deduplicated by slug. Pricing and safety are not verified.'},null,2)+'\n');
console.log('Indexed '+ids.size+' WordPress themes.');
