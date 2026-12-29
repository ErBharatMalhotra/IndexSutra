import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {clevelandArtwork} from '../src/cleveland-art.js';
import {jsonObjectStream} from '../src/json-object-stream.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/cleveland-art-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const headers={'User-Agent':'IndexSutra-catalog/1.0'};
if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
const ref=await fetch('https://api.github.com/repos/ClevelandMuseumArt/openaccess/commits/master',{headers,signal:AbortSignal.timeout(60000)});
if(!ref.ok)throw Error('Cleveland commit HTTP '+ref.status);
const commit=(await ref.json()).sha;
if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid source revision');
if(process.argv.includes('--refresh') && old.commit===commit){
 await writeFile(path,JSON.stringify({...old,checkedAt:new Date().toISOString()},null,2)+'\n');process.exit(0);
}
const url='https://media.githubusercontent.com/media/ClevelandMuseumArt/openaccess/'+commit+'/data.json';
const response=await fetch(url,{signal:AbortSignal.timeout(900000)});
if(!response.ok || !response.body)throw Error('Cleveland data HTTP '+response.status);
const hash=createHash('sha256');let bytes=0,scanned=0;const rows=[],ids=new Set(),urls=new Set();
async function* stream(){for await(const chunk of Readable.fromWeb(response.body)){
 bytes+=chunk.length;if(bytes>600*1024*1024)throw Error('Cleveland snapshot exceeds limit');hash.update(chunk);yield chunk;
}}
for await(const item of jsonObjectStream(stream(),{array:true})){
 scanned++;const row=clevelandArtwork(item);if(!row)continue;
 if(ids.has(row.id)||urls.has(row.url))continue;
 ids.add(row.id);urls.add(row.url);rows.push(row);
}
if(scanned<50000 || rows.length<10000)throw Error('Incomplete Cleveland snapshot '+scanned+'/'+rows.length);
rows.sort((a,b)=>a.id.localeCompare(b.id));
const file='cleveland-artworks.json.gz';
await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('cleveland',[{id:'cleveland-artworks',file,domain:'arts',source:'cleveland',prefix:'cleveland-art-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),commit,sha256:hash.digest('hex'),bytes,scanned,indexed:rows.length,
 scope:'CC0-designated artwork metadata only. Images and descriptive essays are excluded.'},null,2)+'\n');
console.log('Indexed '+rows.length+' Cleveland artworks.');
