import {readFile,writeFile,mkdir,readdir,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {musicBrainzArtist,musicBrainzArtistId} from '../src/musicbrainz.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/musicbrainz-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('MusicBrainz snapshot is within its weekly refresh window.');process.exit(0);
}
execFileSync(process.platform==='win32'?'python':'python3',['scripts/fetch-musicbrainz.py'],{cwd:root,stdio:'inherit'});
const meta=await read('.cache/musicbrainz/current.json');
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='musicbrainz');
const oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const bytes=await readFile(join(root,dir,file)),parsed=JSON.parse(file.endsWith('.gz')?gunzipSync(bytes):bytes);
 for(const row of Array.isArray(parsed)?parsed:[parsed]){const id=musicBrainzArtistId(row.url);if(id)existing.add(id);}
}
const temp=join(root,'.cache/musicbrainz','shards');await mkdir(temp,{recursive:true});
const streams=new Map(),counts={};let indexed=0;
for await(const line of createInterface({input:createReadStream(join(root,'.cache/musicbrainz',meta.snapshot+'.jsonl')),crlfDelay:Infinity})){
 const item=JSON.parse(line),row=musicBrainzArtist(item,meta.snapshot);
 if(!row || existing.has(row.musicbrainzSource.id))continue;
 const shard=row.pack.slice(-2);
 if(!streams.has(shard)){
  streams.set(shard,createWriteStream(join(temp,shard+'.jsonl'),{flags:'w'}));counts[shard]=0;
 }
 const stream=streams.get(shard);
 if(!stream.write(JSON.stringify(row)+'\n'))await once(stream,'drain');
 counts[shard]++;indexed++;
}
await Promise.all([...streams.values()].map(async s=>{s.end();await once(s,'finish');}));
if(indexed<100000 || Object.keys(counts).length<200)throw Error('Incomplete MusicBrainz catalog');
const specs=[];
for(const [shard,count] of Object.entries(counts)){
 const id='mbartist-'+shard,file=id+'.json.gz';
 const text=await readFile(join(temp,shard+'.jsonl'),'utf8');
 const rows=text.trimEnd().split('\n').map(JSON.parse);
 if(rows.length!==count)throw Error('Invalid MusicBrainz shard');
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:'media',source:'musicbrainz',prefix:id+'-'});
}
await replaceSourcePacks('musicbrainz',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^mbartist-[0-9a-f]{2}\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({...meta,checkedAt:new Date().toISOString(),indexed,shards:Object.keys(counts).length,
 license:'CC0-1.0',scope:'MusicBrainz core artist table, excluding special placeholders and records without an artist type. Streamed through the artist table; table SHA-256 is locally computed, not an archive signature verification.'},null,2)+'\n');
console.log('Indexed '+indexed+' MusicBrainz artists in '+specs.length+' shards.');
