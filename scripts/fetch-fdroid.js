import {mkdir,writeFile,readFile,rm,stat} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {execFileSync} from 'node:child_process';
const dir='.cache/fdroid';await mkdir(dir,{recursive:true});
async function download(name){
 const r=await fetch('https://f-droid.org/repo/'+name,{headers:{Range:'bytes=0-'},signal:AbortSignal.timeout(300000)});
 if(!r.ok)throw Error('F-Droid HTTP '+r.status);
 await pipeline(Readable.fromWeb(r.body),createWriteStream(dir+'/'+name+'.tmp'));
}
await download('entry.jar');
const raw=execFileSync('python',['scripts/verify-fdroid.py',dir+'/entry.jar.tmp'],{maxBuffer:2000000});
const entry=JSON.parse(raw);
if(entry.index?.name!=='/index-v2.json' || !/^[a-f0-9]{64}$/.test(entry.index.sha256) ||
 !Number.isSafeInteger(entry.index.size) || entry.index.size>250000000)throw Error('Invalid F-Droid entry');
await download('index-v2.json');
const hash=createHash('sha256');
for await(const chunk of createReadStream(dir+'/index-v2.json.tmp'))hash.update(chunk);
if(hash.digest('hex')!==entry.index.sha256 || (await stat(dir+'/index-v2.json.tmp')).size!==entry.index.size)
 throw Error('F-Droid index changed or hash mismatch; retry later');
await writeFile(dir+'/verified-entry.json',raw);
const {rename}=await import('node:fs/promises');
await rename(dir+'/index-v2.json.tmp',dir+'/index-v2.json').catch(async()=>{await rm(dir+'/index-v2.json',{force:true});await rename(dir+'/index-v2.json.tmp',dir+'/index-v2.json');});

