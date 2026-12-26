import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { meshRecords, meshRecord } from '../src/mesh.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/mesh-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('MeSH is within its weekly refresh window.'); process.exit(0);
}
const base='https://nlmpubs.nlm.nih.gov/projects/mesh/MESH_FILES/xmlmesh/';
async function request(url, method='GET') {
  const r=await fetch(url,{method,signal:AbortSignal.timeout(1800000)});
  if (!r.ok || r.url!==url || !r.headers.get('content-type')?.includes('xml'))
    throw Error('Invalid MeSH response '+url+' '+r.status);
  return r;
}
let version;
for (const y of [new Date().getUTCFullYear()+1,new Date().getUTCFullYear()]) {
  try { await request(base+'desc'+y+'.xml','HEAD'); version=y; break; } catch {}
}
if (!version) throw Error('No current MeSH descriptor release found');
const sources={};
for (const [kind,file] of [['descriptor','desc'],['supplemental','supp']]) {
  const url=base+file+version+'.xml', head=await request(url,'HEAD');
  sources[kind]={url,etag:head.headers.get('etag'),length:Number(head.headers.get('content-length')) || null};
}
if (process.argv.includes('--refresh') && previous.version===version &&
    Object.keys(sources).every(k => sources[k].etag && sources[k].etag===previous.sources?.[k]?.etag)) {
  previous.checkedAt=new Date().toISOString();
  await writeFile(manifestPath,JSON.stringify(previous,null,2)+'\n'); process.exit(0);
}
const groups=new Map(), ids=new Set(), counts={};
for (const [kind,source] of Object.entries(sources)) {
  const response=await request(source.url);
  if (source.etag && response.headers.get('etag')!==source.etag) throw Error('MeSH changed during download');
  const hash=createHash('sha256'); let bytes=0,scanned=0,indexed=0;
  async function* checked() {
    for await (const chunk of Readable.fromWeb(response.body)) { hash.update(chunk); bytes+=chunk.length; yield chunk; }
  }
  for await (const xml of meshRecords(checked(),kind)) {
    scanned++;
    const row=meshRecord(xml,kind,version);
    if (!row) continue;
    if (ids.has(row.id)) throw Error('Duplicate MeSH UI '+row.id);
    ids.add(row.id); indexed++;
    if (!groups.has(row.pack)) groups.set(row.pack,[]);
    groups.get(row.pack).push(row);
  }
  if (source.length && !response.headers.get('content-encoding') && source.length!==bytes)
    throw Error('Incomplete MeSH download '+kind);
  if (indexed<(kind==='descriptor'?25000:100000)) throw Error('Incomplete MeSH catalog '+kind);
  source.sha256=hash.digest('hex'); source.bytes=bytes;
  counts[kind]={scanned,indexed};
  console.log(kind+': '+indexed+' indexed');
}
if (groups.size!==13) throw Error('Incomplete MeSH partitions');
const packs=[];
for (const [id,rows] of groups) {
  rows.sort((a,b) => a.id.localeCompare(b.id));
  const file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  packs.push({id,file,domain:'health',source:'mesh',prefix:id==='mesh-descriptors'?'mesh-d':'mesh-c'});
}
await replaceSourcePacks('mesh',packs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),version,sources,counts,
  terms:'https://www.nlm.nih.gov/databases/download/terms_and_conditions_mesh.html',
  attribution:'National Library of Medicine. MeSH '+version+'. NLM does not endorse this project.'},null,2)+'\n');
