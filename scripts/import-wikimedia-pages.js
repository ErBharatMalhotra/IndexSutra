import {readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {wikiEditions,wikiPage} from '../src/wikimedia-pages.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/wikimedia-pages-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<30*86400000){
 console.log('Wikimedia pages are within their monthly refresh window.');process.exit(0);
}
execFileSync(process.execPath,['scripts/fetch-wikimedia-pages.js'],{cwd:root,stdio:'inherit'});
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='wikimediapages');
const oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
const hosts=new Set(wikiEditions.map(e=>e.lang+'.'+e.project+'.org'));
function wikiKey(url){
 try{const u=new URL(url);if(!hosts.has(u.hostname) || !u.pathname.startsWith('/wiki/'))return '';
  return u.hostname+'/'+decodeURIComponent(u.pathname.slice(6)).replaceAll(' ','_');
 }catch{return '';}
}
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const b=await readFile(join(root,dir,file)),rows=JSON.parse(file.endsWith('.gz')?gunzipSync(b):b);
 for(const row of Array.isArray(rows)?rows:[rows]){const key=wikiKey(row.url);if(key)existing.add(key);}
}
const specs=[],counts={},ids=new Set();let indexed=0;
for(const {lang,project} of wikiEditions){

 const name=lang+project,packs=new Map();
 const lines=(await readFile(join(root,'.cache/wikimedia-pages',name+'.jsonl'),'utf8')).trimEnd().split('\n');
 for(const line of lines){
  const [id,title]=JSON.parse(line),row=wikiPage(lang,project,id,title);
  if(!row || existing.has(wikiKey(row.url)))continue;
  if(ids.has(row.id))throw Error('Duplicate Wikimedia page ID');ids.add(row.id);
  if(!packs.has(row.pack))packs.set(row.pack,[]);
  packs.get(row.pack).push(row);indexed++;counts[name]=(counts[name]||0)+1;
 }
 for(const [id,rows] of packs){
  const file=id+'.json.gz',domain=rows[0].domain;
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'wikimediapages',prefix:id+'-'});
 }
}
if(indexed<300000 || Object.keys(counts).length!==wikiEditions.length)throw Error('Incomplete Wikimedia catalog');
await replaceSourcePacks('wikimediapages',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^wiki-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
const checksums=await read('.cache/wikimedia-pages/manifest.json');
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed,counts,checksums,
 scope:'Non-redirect main-namespace page titles from the selected Wikimedia editions. No page content copied; pages include subpages and dictionary entries.'},null,2)+'\n');
console.log('Indexed '+indexed+' Wikimedia pages in '+specs.length+' packs.');

