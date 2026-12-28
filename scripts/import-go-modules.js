import{readFile,writeFile,readdir}from'node:fs/promises';import{join}from'node:path';
import{gzipSync,gunzipSync}from'node:zlib';import{root,canonicalUrl}from'../src/catalog.js';
import{goModule}from'../src/go-modules.js';import{replaceSourcePacks}from'../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8')),path=join(root,'data/go-modules-manifest.json');
let state={cursor:new Date(Date.now()-30*86400000).toISOString()};try{state=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='gomodules');
 // Existing catalog URLs take precedence over newly discovered Go modules.
const occupied=new Set(), indexDir=join(root,'data/indexes'), resourceDir=join(root,'data/resources');
const own=new Set(old.map(p=>p.file));
function collect(text){
 if(!text.includes('pkg.go.dev'))return;
 const data=JSON.parse(text);
 for(const row of Array.isArray(data)?data:[data]){
  if(typeof row.url==='string' && row.url.includes('pkg.go.dev')){
   try{occupied.add(canonicalUrl(row.url));}catch{}
  }
 }
}
for(const file of await readdir(resourceDir))if(file.endsWith('.json'))collect(await readFile(join(resourceDir,file),'utf8'));
for(const file of await readdir(indexDir)){
 if(own.has(file)||!(/\.json(?:\.gz)?$/.test(file)))continue;
 const bytes=await readFile(join(indexDir,file));
 collect((file.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8'));
}
const rows=new Map();
for(const p of old)for(const r of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))))rows.set(r.goModuleSource.path,r);
let cursor=state.cursor;
for(let page=0;page<50;page++){
 const url=new URL('https://index.golang.org/index');url.search=new URLSearchParams({limit:'1000',since:cursor});
 const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error('Go index HTTP '+response.status);
 const body=(await response.text()).trim();if(!body)break;
 const entries=body.split('\n').map(JSON.parse);let max=cursor;
 for(const x of entries){
  if(x.Timestamp>max)max=x.Timestamp;
  const row=goModule(x);if(!row)continue;
  const prior=rows.get(row.name);
  if(!prior || prior.goModuleSource.timestamp<row.goModuleSource.timestamp)rows.set(row.name,row);
 }
 if(max===cursor)throw Error('Go index cursor did not advance');
 cursor=max;await new Promise(r=>setTimeout(r,500));
}
if(!rows.size)throw Error('Empty Go index');
for(const [key,row] of rows)if(occupied.has(canonicalUrl(row.url)))rows.delete(key);
const groups=new Map();for(const r of rows.values()){if(!groups.has(r.pack))groups.set(r.pack,[]);groups.get(r.pack).push(r);}
const specs=[];for(const [id,items] of groups){
 items.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain:'development',source:'gomodules',prefix:id+'-'});
}
await replaceSourcePacks('gomodules',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),cursor,indexed:rows.size,
 scope:'Go proxy index since the initial 30-day window; up to 50 pages per run. One most recently observed version per module, not necessarily latest release.'},null,2)+'\n');
console.log('Indexed '+rows.size+' Go modules.');
