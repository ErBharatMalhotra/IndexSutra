import {readFile,writeFile,readdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {pypiProject,pypiName} from '../src/pypi.js';
import {replaceSourcePacks} from '../src/pack-registry.js';

const path=join(root,'data/pypi-manifest.json'),index=join(root,'data/indexes');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000)process.exit(0);
const response=await fetch('https://pypi.org/simple/',{headers:{Accept:'application/vnd.pypi.simple.v1+json'},signal:AbortSignal.timeout(180000)});
if(!response.ok)throw Error('PyPI HTTP '+response.status);
const data=await response.json();
if(!Array.isArray(data.projects) || data.projects.length<500000)throw Error('Incomplete PyPI index');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const old=registry.filter(p=>p.source==='pypi'),own=new Set(old.map(p=>p.file)),occupied=new Set();
function collect(bytes){
  const text=bytes.toString('utf8');if(!text.toLowerCase().includes('pypi.'))return;
  const value=JSON.parse(text);
  for(const row of Array.isArray(value)?value:[value]){const name=pypiName(row.url);if(name)occupied.add(name);}
}
for(const file of await readdir(join(root,'data/resources')))if(file.endsWith('.json'))collect(await readFile(join(root,'data/resources',file)));
for(const file of await readdir(index)){
  if(own.has(file) || !/\.json(?:\.gz)?$/.test(file))continue;
  const bytes=await readFile(join(index,file));collect(file.endsWith('.gz')?gunzipSync(bytes):bytes);
}
const groups=new Map(),names=new Set();
for(const project of data.projects){
  const row=pypiProject(project.name);
  if(!row || names.has(row.name) || occupied.has(row.name))continue;
  names.add(row.name);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
if(names.size<500000 || groups.size!==256)throw Error('Incomplete normalized PyPI index');
const specs=[];
for(const [id,rows] of groups){
  rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(index,file);
  await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
  specs.push({id,file,domain:'development',source:'pypi',prefix:id+'-'});
}
await replaceSourcePacks('pypi',specs);
for(const p of old)if(!groups.has(p.id) && /^pypi-[a-f0-9]{2}\.json\.gz$/.test(p.file))await rm(join(index,p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),source:'https://pypi.org/simple/',
  serial:response.headers.get('x-pypi-last-serial'),reported:data.projects.length,indexed:names.size,
  scope:'Registered project names only. Registration does not establish installability, license or safety.'},null,2)+'\n');
console.log('Indexed '+names.size+' registered PyPI projects.');
