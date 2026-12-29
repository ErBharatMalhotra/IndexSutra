import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {izzyApp} from '../src/izzy-on-droid.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const pin='3BF0D6ABFEAE2F401707B6D966BE743BF0EEE49C2561B9BA39073711F628937A';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const manifest=join(root,'data/izzy-manifest.json');let old={};
try{old=JSON.parse(await readFile(manifest,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const dir=join(root,'.cache/izzy');await mkdir(dir,{recursive:true});
async function download(name){
 const r=await fetch('https://apt.izzysoft.de/fdroid/repo/'+name,{signal:AbortSignal.timeout(300000)});
 if(!r.ok)throw Error('IzzyOnDroid HTTP '+r.status);
 await pipeline(Readable.fromWeb(r.body),createWriteStream(join(dir,name)));
}
await download('entry.jar');
const entry=JSON.parse(execFileSync('python',['scripts/verify-fdroid.py',join(dir,'entry.jar'),pin],{cwd:root}));
if(entry.index?.name!=='/index-v2.json'||!/^[a-f0-9]{64}$/.test(entry.index.sha256)||entry.index.size>100000000)throw Error('Invalid Izzy index descriptor');
await download('index-v2.json');const file=join(dir,'index-v2.json'),hash=createHash('sha256');
for await(const chunk of createReadStream(file))hash.update(chunk);
if(hash.digest('hex')!==entry.index.sha256 || (await stat(file)).size!==entry.index.size)throw Error('Izzy index checksum mismatch');
const index=JSON.parse(await readFile(file,'utf8')),registry=await read('data/pack-registry.json'),existing=new Set();
for(const spec of registry.filter(p=>p.source==='fdroid')){
 const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',spec.file))));
 for(const row of rows)existing.add(row.fdroidSource.package.toLowerCase());
}
const rows=[];for(const [id,pkg] of Object.entries(index.packages)){
 if(existing.has(id.toLowerCase()))continue;
 const row=izzyApp(id,pkg);if(row)rows.push(row);
}
if(Object.keys(index.packages).length<1000 || rows.length<100)throw Error('Incomplete Izzy catalog');
rows.sort((a,b)=>a.id.localeCompare(b.id));const pack='izzy-mobile.json.gz';
await writeFile(join(root,'data/indexes',pack),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('izzyondroid',[{id:'izzy-mobile',file:pack,domain:'mobile',source:'izzyondroid',prefix:'izzy-app-'}]);
await writeFile(manifest,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.length,
 indexSha256:entry.index.sha256,signingKeyFingerprint:pin,
 scope:'Signed IzzyOnDroid app metadata, excluding package IDs already indexed from F-Droid. App licenses vary.'},null,2)+'\n');
console.log('Indexed '+rows.length+' additional IzzyOnDroid apps.');
