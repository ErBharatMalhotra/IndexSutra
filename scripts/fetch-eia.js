import {mkdir,readFile,writeFile,stat,rename} from 'node:fs/promises';
import {createWriteStream,createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {execFileSync} from 'node:child_process';
const datasets=['SEDS','INTL','COAL','NG','PET','EMISS','STEO','ELEC'];
const dir='.cache/eia';await mkdir(dir,{recursive:true});
for(const name of datasets){
 const url='https://www.eia.gov/opendata/bulk/'+name+'.zip',file=dir+'/'+name+'.zip',meta=file+'.json';
 const probe=await fetch(url,{headers:{Range:'bytes=0-0'},signal:AbortSignal.timeout(60000)});
 const length=Number(probe.headers.get('content-range')?.split('/')[1]),etag=probe.headers.get('etag'),
   modified=probe.headers.get('last-modified');
 await probe.body?.cancel();
 if(probe.status!==206 || !Number.isSafeInteger(length) || length<1000)throw Error('EIA probe failed: '+name);
 let saved={};try{saved=JSON.parse(await readFile(meta,'utf8'));}catch{}
 let size=0;try{size=(await stat(file)).size;}catch{}
 if(size===length && saved.length===length && (etag ? saved.etag===etag : modified && saved.modified===modified))continue;
 const r=await fetch(url,{headers:{Range:'bytes=0-'},signal:AbortSignal.timeout(900000)});
 if(r.status!==206 || !r.headers.get('content-range')?.startsWith('bytes 0-'))throw Error('EIA download failed: '+name);
 await pipeline(Readable.fromWeb(r.body),createWriteStream(file+'.tmp'));
 if((await stat(file+'.tmp')).size!==length)throw Error('Incomplete EIA archive: '+name);
 await rename(file+'.tmp',file);
 const hash=createHash('sha256');for await(const block of createReadStream(file))hash.update(block);
 await writeFile(meta,JSON.stringify({url,length,etag,modified,sha256:hash.digest('hex')}));
 console.log('Downloaded '+name+' '+length+' bytes');
}
execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-eia.py'],{stdio:'inherit'});
