import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {obsidianPlugin} from '../src/obsidian.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/obsidian-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const headers={'User-Agent':'IndexSutra'};
if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
const commit=await fetch('https://api.github.com/repos/obsidianmd/obsidian-releases/commits/master',{headers,signal:AbortSignal.timeout(90000)});
if(!commit.ok)throw Error('Obsidian commit HTTP '+commit.status);
const revision=(await commit.json()).sha;
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid revision');
const response=await fetch('https://raw.githubusercontent.com/obsidianmd/obsidian-releases/'+revision+'/community-plugins.json',{signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('Obsidian directory HTTP '+response.status);
const items=await response.json(),groups=new Map(),ids=new Set();
for(const item of items){
 const row=obsidianPlugin(item,revision);if(!row || ids.has(row.id))continue;
 ids.add(row.id);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
if(ids.size<1000)throw Error('Incomplete Obsidian directory');
await mkdir(join(root,'data/indexes'),{recursive:true});
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='obsidian'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'productivity',source:'obsidian',prefix:id+'-'});
}
await replaceSourcePacks('obsidian',specs);
for(const p of previous)if(!groups.has(p.id) && /^obsidian-plugins-[a-f0-9]\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),revision,indexed:ids.size,
 scope:'Official Obsidian community plugin directory. Inclusion does not certify safety or pricing.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Obsidian plugins.');
