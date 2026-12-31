import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {OPENSTAX_API,openStaxBook} from '../src/openstax.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/openstax-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
const response=await fetch(OPENSTAX_API,{signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('OpenStax HTTP '+response.status);
const data=await response.json(),groups=new Map(),ids=new Set();
for(const book of data.books || []){
 const row=openStaxBook(book);if(!row || ids.has(row.id))continue;
 ids.add(row.id);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
const byDomain=groups;
if(ids.size<60)throw Error('Incomplete OpenStax catalog');
await mkdir(join(root,'data/indexes'),{recursive:true});
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='openstax'),specs=[];
for(const [id,rows] of byDomain){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:rows[0].domain,source:'openstax',prefix:id+'-'});
}
await replaceSourcePacks('openstax',specs);
for(const p of previous)if(!byDomain.has(p.id) && /^openstax-[a-z]+\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,source:OPENSTAX_API,
 scope:'Live OpenStax catalog books. Consult each book page for its license and current terms.'},null,2)+'\n');
console.log('Indexed '+ids.size+' OpenStax textbooks.');
