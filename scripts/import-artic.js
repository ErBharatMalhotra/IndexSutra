import { mkdir, readFile, writeFile, stat, rename } from 'node:fs/promises';
import { createWriteStream, createReadStream } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { articArtwork } from '../src/artic.js';
import { jsonObjectStream } from '../src/json-object-stream.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const url='https://artic-api-data.s3.amazonaws.com/artic-api-data.tar.bz2';
const manifestPath=join(root,'data/artic-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Art Institute snapshot is within its weekly refresh window.'); process.exit(0);
}
const head=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(60000)});
const etag=head.headers.get('etag'), length=Number(head.headers.get('content-length'));
if (!head.ok || !etag || !Number.isSafeInteger(length) || length<1000000) throw Error('Invalid AIC archive headers');
if (previous.etag===etag && process.argv.includes('--refresh')) {
  previous.checkedAt=new Date().toISOString();
  await writeFile(manifestPath,JSON.stringify(previous,null,2)+'\n');
  console.log('Art Institute archive is unchanged.'); process.exit(0);
}
const dir=join(root,'.cache','artic'), archive=join(dir,'data.tar.bz2'), metadata=archive+'.json';
await mkdir(dir,{recursive:true});
let cached=false;
try {
  const m=JSON.parse(await readFile(metadata,'utf8'));
  cached=m.etag===etag && (await stat(archive)).size===length;
} catch (error) { if (error.code!=='ENOENT') throw error; }
if (!cached) {
  const response=await fetch(url,{signal:AbortSignal.timeout(600000)});
  if (!response.ok || response.headers.get('etag')!==etag) throw Error('AIC archive changed during download');
  await pipeline(Readable.fromWeb(response.body),createWriteStream(archive+'.part'));
  if ((await stat(archive+'.part')).size!==length) throw Error('Incomplete AIC archive');
  await rename(archive+'.part',archive);
  await writeFile(metadata,JSON.stringify({etag,length}));
}
const hash=createHash('sha256');
for await (const chunk of createReadStream(archive)) hash.update(chunk);
const child=spawn('tar',['-xjOf',archive,'artic-api-data/json/artworks'],{stdio:['ignore','pipe','pipe']});
let errors=''; child.stderr.on('data',c => { errors=(errors+c).slice(-4000); });
const exit=once(child,'exit');
const rows=[], ids=new Set();
let scanned=0;
for await (const item of jsonObjectStream(child.stdout)) {
  scanned++;
  const row=articArtwork(item);
  if (!row || ids.has(row.id)) continue;
  ids.add(row.id); rows.push(row);
}
const [code]=await exit;
if (code!==0 || scanned<50000 || rows.length<10000) throw Error('AIC archive incomplete: '+code+' '+errors);
rows.sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/aic-artworks.json.gz'),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('artic',[{id:'aic-artworks',file:'aic-artworks.json.gz',domain:'arts',source:'artic',prefix:'aic-artwork-'}]);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),source:url,etag,
  sha256:hash.digest('hex'),scanned,indexed:rows.length,metadataLicense:'CC0',
  scope:'Artwork metadata flagged is_public_domain. Images and descriptive essays are not imported.'},null,2)+'\n');
console.log('Indexed '+rows.length+' public-domain-flagged artworks from '+scanned+' records.');
