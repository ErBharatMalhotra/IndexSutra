import {mkdir,writeFile,readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {wikiEditions} from '../src/wikimedia-pages.js';
import {execFileSync} from 'node:child_process';
const dir='.cache/wikimedia-pages';await mkdir(dir,{recursive:true});
async function get(url){
 const r=await fetch(url,{headers:{Range:'bytes=0-'},signal:AbortSignal.timeout(300000)});
 if(!r.ok)throw Error('Wikimedia HTTP '+r.status+' '+url);return Buffer.from(await r.arrayBuffer());
}
const manifest={};
for(const {lang,project} of wikiEditions){
 const name=lang+project,base='https://dumps.wikimedia.org/'+name+'/latest/'+name+'-latest-';
 const sums=(await get(base+'sha1sums.txt')).toString();
 const match=sums.match(new RegExp('^([a-f0-9]{40})  '+name+'-([0-9]{8})-page\\.sql\\.gz$','m'));
 if(!match)throw Error('Missing page checksum '+name);
 let bytes;
 try{bytes=await readFile(dir+'/'+name+'.sql.gz');}catch(e){if(e.code!=='ENOENT')throw e;}
 const digest=b=>createHash('sha1').update(b).digest('hex');
 if(!bytes || digest(bytes)!==match[1]){
  bytes=await get(base+'page.sql.gz');if(digest(bytes)!==match[1])throw Error('Checksum mismatch '+name);
  await writeFile(dir+'/'+name+'.sql.gz',bytes);
 }
 execFileSync('python',['scripts/extract-wikimedia.py',dir+'/'+name+'.sql.gz',dir+'/'+name+'.jsonl']);
 manifest[name]={date:match[2],sha1:match[1]};
 console.log(name);
}
await writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');

