import {readFile,writeFile,rename,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {MCP_REGISTRY,registryServer} from '../src/mcp-registry.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/mcp-registry-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const groups=new Map(),names=new Set(),cursors=new Set();let cursor='',pages=0,scanned=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(url){
 for(let attempt=0;attempt<5;attempt++){
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(90000)});
   if(res.ok)return await res.json();
   if(res.status!==429 && res.status<500)throw Error('MCP registry HTTP '+res.status);
  }catch(error){if(attempt===4)throw error;}
  await sleep(2000*2**attempt);
 }
 throw Error('MCP registry unavailable');
}
do{
 const url=new URL(MCP_REGISTRY);url.searchParams.set('limit','100');url.searchParams.set('version','latest');
 if(cursor)url.searchParams.set('cursor',cursor);
 const page=await request(url);
 if(!Array.isArray(page.servers) || !page.metadata || page.metadata.count!==page.servers.length)
  throw Error('Invalid MCP registry page');
 for(const item of page.servers){
  scanned++;const row=registryServer(item);if(!row)continue;
  if(names.has(row.mcpRegistrySource.name))throw Error('Duplicate MCP server name');
  names.add(row.mcpRegistrySource.name);
  if(!groups.has(row.pack))groups.set(row.pack,[]);
  groups.get(row.pack).push(row);
 }
 pages++;cursor=page.metadata.nextCursor || '';
 if(cursor && cursors.has(cursor))throw Error('Repeated MCP registry cursor');
 if(cursor)cursors.add(cursor);
 if(pages>10000)throw Error('MCP registry pagination limit exceeded');
 await sleep(250);
}while(cursor);
if(names.size<1000 || pages<10)throw Error('Incomplete MCP registry snapshot');
const registry=await read('data/pack-registry.json'),previous=registry.filter(p=>p.source==='mcpregistry'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'ai',source:'mcpregistry',prefix:id+'-'});
}
await replaceSourcePacks('mcpregistry',specs);
for(const p of previous)if(!specs.some(s=>s.file===p.file) && /^mcp-registry-[a-f0-9]\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),source:MCP_REGISTRY,pages,scanned,
 indexed:names.size,scope:'Latest active server versions declaring a package or supported remote transport. Registry publication does not certify server safety or availability.'},null,2)+'\n');
console.log('Indexed '+names.size+' active MCP servers from '+pages+' pages.');
