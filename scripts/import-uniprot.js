import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createInterface } from 'node:readline';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { proteinRecord } from '../src/uniprot.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/uniprot-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('UniProt is within its weekly refresh window.'); process.exit(0);
}
const params={query:'reviewed:true',format:'tsv',
  fields:'accession,protein_name,gene_names,organism_name,organism_id,protein_existence,annotation_score'};
function endpoint(path,extra={}) {
  const u=new URL('https://rest.uniprot.org/uniprotkb/'+path);
  for (const [k,v] of Object.entries({...params,...extra})) u.searchParams.set(k,v);
  return u;
}
async function request(url) {
  const r=await fetch(url,{signal:AbortSignal.timeout(1800000)});
  if (!r.ok || !r.headers.get('content-type')?.includes('text/plain')) throw Error('UniProt HTTP '+r.status);
  return r;
}
const probe=await request(endpoint('search',{size:'1'}));
const release=probe.headers.get('x-uniprot-release'), expected=Number(probe.headers.get('x-total-results'));
await probe.text();
if (!/^\d{4}_\d{2}$/.test(release || '') || expected<500000) throw Error('Invalid UniProt release');
if (process.argv.includes('--refresh') && previous.release===release && previous.expected===expected) {
  previous.checkedAt=new Date().toISOString();
  await writeFile(manifestPath,JSON.stringify(previous,null,2)+'\n'); process.exit(0);
}
const response=await request(endpoint('stream'));
if (response.headers.get('x-uniprot-release')!==release) throw Error('UniProt release changed');
const hash=createHash('sha256');
async function* checked() {
  for await (const chunk of Readable.fromWeb(response.body)) { hash.update(chunk); yield chunk; }
}
const lines=createInterface({input:Readable.from(checked()),crlfDelay:Infinity});
const groups=new Map(), ids=new Set(); let scanned=0, header=false, skipped=0;
for await (const line of lines) {
  if (!header) {
    if (!line.startsWith('Entry\tProtein names\tGene Names\tOrganism\tOrganism (ID)\tProtein existence\tAnnotation'))
      throw Error('Unexpected UniProt columns');
    header=true; continue;
  }
  if (!line) continue;
  scanned++;
  const row=proteinRecord(line.split('\t'),release);
  if (!row) { skipped++; continue; }
  if (ids.has(row.id)) throw Error('Duplicate UniProt accession '+row.id);
  ids.add(row.id);
  if (!groups.has(row.pack)) groups.set(row.pack,[]);
  groups.get(row.pack).push(row);
}
if (!header || scanned!==expected || groups.size!==16 || ids.size<500000)
  throw Error('Incomplete UniProt stream: '+scanned+' of '+expected);
const packs=[];
for (const [id,rows] of groups) {
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  packs.push({id,file,domain:'biology',source:'uniprot',prefix:'uniprot-'});
}
await replaceSourcePacks('uniprot',packs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),release,expected,scanned,
  indexed:ids.size,skipped,sha256:hash.digest('hex'),source:endpoint('stream').href,
  attribution:'UniProt Consortium · CC BY 4.0',license:'https://creativecommons.org/licenses/by/4.0/'},null,2)+'\n');
console.log('Indexed '+ids.size+' reviewed UniProtKB records.');
