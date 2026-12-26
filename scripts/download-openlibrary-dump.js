import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { root } from '../src/catalog.js';
const date=process.argv.find(a => a.startsWith('--date='))?.slice(7);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw Error('Supply a monthly dump date with --date=YYYY-MM-DD');
const dir=join(root,'.cache','openlibrary-dumps');
await mkdir(dir,{recursive:true});
const file=join(dir,'works-'+date+'.txt.gz'), meta=file+'.json';
const url='https://openlibrary.org/data/ol_dump_works_'+date+'.txt.gz';
const head=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(60000)});
const length=Number(head.headers.get('content-length')), etag=head.headers.get('etag');
if (!head.ok || !Number.isSafeInteger(length) || !etag) throw Error('Dump size or ETag unavailable');
let offset=0;
try {
  const saved=JSON.parse(await readFile(meta,'utf8'));
  const size=(await stat(file)).size;
  if (saved.etag === etag && saved.length === length && size<=length) offset=size;
} catch (error) { if (error.code !== 'ENOENT') throw error; }
if (offset===length) { console.log('Dump already downloaded.'); process.exit(0); }
const response=await fetch(url,{headers:offset ? {Range:'bytes='+offset+'-','If-Range':etag} : {}});
if (!response.ok || (offset && (response.status!==206 ||
    !response.headers.get('content-range')?.startsWith('bytes '+offset+'-'))))
  throw Error('Dump download or resume rejected: '+response.status);
await writeFile(meta,JSON.stringify({url,etag,length},null,2)+'\n');
let received=offset, next=offset+100*1024*1024;
const input=Readable.fromWeb(response.body);
input.on('data',chunk => {
  received+=chunk.length;
  if (received>=next) { console.log('Downloaded '+Math.round(received/1048576)+' MiB / '+Math.round(length/1048576)); next+=100*1048576; }
});
await pipeline(input,createWriteStream(file,{flags:offset ? 'a' : 'w'}));
if (received!==length) throw Error('Incomplete download '+received+' / '+length);
console.log('Downloaded complete Open Library works dump '+date);
