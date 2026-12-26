import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { parseDebianStanza, debianPackage } from '../src/debian.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const suite='trixie', base='https://deb.debian.org/debian/dists/'+suite;
const manifestPath=join(root,'data/debian-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Debian snapshot is within its weekly refresh window.'); process.exit(0);
}
async function get(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
  if (!response.ok) throw Error('Debian archive HTTP '+response.status);
  return response;
}
const release=await (await get(base+'/Release')).text();
if (!release.split('\n').includes('Codename: '+suite)) throw Error('Unexpected Debian suite');
const path='main/binary-amd64/Packages.gz';
const shaBlock=release.split('SHA256:\n')[1]?.split(/\n[^ ]/)[0] || '';
const match=shaBlock.split('\n').map(l => l.trim().match(/^([a-f0-9]{64})\s+(\d+)\s+(.+)$/))
  .find(m => m?.[3]===path);
if (!match) throw Error('Missing Debian SHA256');
const bytes=Buffer.from(await (await get(base+'/main/binary-amd64/by-hash/SHA256/'+match[1])).arrayBuffer());
if (bytes.length!==Number(match[2]) || createHash('sha256').update(bytes).digest('hex')!==match[1])
  throw Error('Debian package index checksum mismatch');
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const oldPacks=registry.filter(p => p.source==='debian'), oldDomains=new Map();
for (const pack of oldPacks) {
  const rows=JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',pack.file))));
  for (const row of rows) oldDomains.set(row.debianSource.package,pack.domain);
}
const groups=new Map(), seen=new Set();
for (const stanza of gunzipSync(bytes).toString('utf8').split('\n\n')) {
  const fields=parseDebianStanza(stanza);
  const row=debianPackage(fields,suite,oldDomains.get(fields.Package));
  if (!row || seen.has(row.debianSource.package)) continue;
  seen.add(row.debianSource.package);
  if (!groups.has(row.domain)) groups.set(row.domain,[]);
  groups.get(row.domain).push(row);
}
if (seen.size<40000 || groups.size<10) throw Error('Unexpectedly small Debian index');
const specs=[];
for (const [domain,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file='debian-'+domain+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:'debian-'+domain,file,domain,source:'debian',prefix:'debian-'+domain+'-'});
}
await replaceSourcePacks('debian',specs);
for (const pack of oldPacks) {
  if (!specs.some(p => p.file===pack.file) && /^debian-[a-z0-9-]+\.json\.gz$/.test(pack.file))
    await rm(join(root,'data/indexes',pack.file),{force:true});
}
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),suite,architecture:'amd64',
  source:base+'/'+path,release:base+'/Release',sha256:match[1],indexed:seen.size,
  scope:'Main archive amd64 and architecture-independent packages. Debug, transitional and selected excluded packages omitted. SHA256 checked against HTTPS Release metadata.',
  domains:Object.fromEntries([...groups].map(([d,r]) => [d,r.length]))},null,2)+'\n');
console.log('Indexed '+seen.size+' Debian packages across '+groups.size+' domains.');
