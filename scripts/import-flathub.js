import {readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {flathubApp} from '../src/flathub.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/flathub-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
execFileSync(process.platform==='win32'?'python':'python3',['scripts/fetch-flathub.py',
  ...(process.argv.includes('--use-cached')?['--use-cached']:[])],{cwd:root,stdio:'inherit'});
const snapshot=await read('.cache/flathub/snapshot.json');
if(!process.argv.includes('--force') && JSON.stringify(snapshot.sha256)===JSON.stringify(old.sha256)){console.log('Flathub unchanged.');process.exit(0);}
const apps=await read('.cache/flathub/apps.json'),groups=new Map(),ids=new Set();
for(const app of apps){
 const row=flathubApp(app);if(!row || ids.has(row.id))throw Error('Invalid Flathub application');
 ids.add(row.id);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
}
if(ids.size!==snapshot.count || ids.size<2000)throw Error('Incomplete Flathub catalog');
const registry=await read('data/pack-registry.json'),previous=registry.filter(p=>p.source==='flathub'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:rows[0].domain,source:'flathub',prefix:id+'-'});
}
await replaceSourcePacks('flathub',specs);
for(const p of previous)if(!specs.some(s=>s.file===p.file) && /^flathub-[a-z]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({...snapshot,checkedAt:new Date().toISOString(),
 scope:'Desktop and console application IDs, names, categories and architectures. Project licenses are upstream declarations; pricing is unknown.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Flathub applications.');
