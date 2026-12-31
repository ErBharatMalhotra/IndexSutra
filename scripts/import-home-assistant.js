import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createWriteStream} from 'node:fs';
import {root} from '../src/catalog.js';
import {homeAssistantIntegration} from '../src/home-assistant.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/home-assistant-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const cache=join(root,'.cache');await mkdir(cache,{recursive:true});
let revision,archive;
if(process.argv.includes('--local')){
 revision=(await readFile(join(cache,'home-assistant-revision.txt'),'utf8')).trim();archive=join(cache,'home-assistant-core.tar.gz');
}else{
 const headers={Accept:'application/vnd.github+json','User-Agent':'IndexSutra'};
 if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
 const r=await fetch('https://api.github.com/repos/home-assistant/core/commits/dev',{headers,signal:AbortSignal.timeout(90000)});
 if(!r.ok)throw Error('Home Assistant commit HTTP '+r.status);
 revision=(await r.json()).sha;
 if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid Home Assistant revision');
 archive=join(cache,'home-assistant-core.tar.gz');
 const res=await fetch('https://codeload.github.com/home-assistant/core/tar.gz/'+revision,{signal:AbortSignal.timeout(600000)});
 if(!res.ok || !res.body)throw Error('Home Assistant archive HTTP '+res.status);
 await pipeline(Readable.fromWeb(res.body),createWriteStream(archive));
}
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid Home Assistant revision');
const raw=execFileSync(process.platform==='win32'?'python':'python3',[join(root,'scripts/extract-home-assistant.py'),archive],{maxBuffer:32*1024*1024});
const entries=JSON.parse(raw),groups=new Map(),ids=new Set();
for(const [slug,item] of entries){
 const row=homeAssistantIntegration(slug,item,revision);if(!row)continue;
 if(ids.has(row.id))throw Error('Duplicate Home Assistant ID');ids.add(row.id);
 if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
if(ids.size<1000)throw Error('Incomplete Home Assistant snapshot');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='homeassistant'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:rows[0].domain,source:'homeassistant',prefix:id+'-'});
}
await replaceSourcePacks('homeassistant',specs);
for(const p of previous)if(!groups.has(p.id) && /^ha-integrations-[a-z-]+\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),revision,indexed:ids.size,
 scope:'Home Assistant Core integration manifests. Categories determine the primary domain. Quality scale and connection class are source declarations.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Home Assistant integrations.');
