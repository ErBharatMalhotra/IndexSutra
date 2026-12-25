import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { root } from '../src/catalog.js';
import { rorOrganization } from '../src/ror.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/ror-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<30*86400000) {
  console.log('ROR is within its monthly refresh window.'); process.exit(0);
}
async function get(url) {
  const response=await fetch(url,{headers:{'User-Agent':'IndexSutra/1.0 (https://github.com/ErBharatMalhotra/IndexSutra)'},signal:AbortSignal.timeout(240000)});
  if (!response.ok) throw Error('ROR download HTTP ' + response.status);
  return response;
}
const metadata=await (await get('https://zenodo.org/api/records/6347574')).json();
const file=metadata.files?.find(f => f.key.endsWith('-ror-data.zip'));
if (!file || !/^https:\/\/zenodo\.org\/api\/records\/\d+\/files\//.test(file.links?.self || ''))
  throw Error('Unexpected ROR release metadata');
const input=process.argv.find(a => a.startsWith('--file='));
const zip=input ? await readFile(input.slice(7)) : Buffer.from(await (await get(file.links.self)).arrayBuffer());
const [algorithm,checksum]=String(file.checksum || '').split(':');
if (!['md5','sha256'].includes(algorithm) || createHash(algorithm).update(zip).digest('hex') !== checksum)
  throw Error('ROR release checksum mismatch');
const contents=unzipSync(zip,{filter:f => f.name.endsWith('-ror-data.json')});
const files=Object.values(contents);
if (files.length !== 1) throw Error('Expected exactly one ROR JSON file');
const raw=JSON.parse(Buffer.from(files[0]).toString('utf8'));
const wikidata=JSON.parse(await readFile(join(root,'data/indexes/wikidata.json'),'utf8'));
const known=new Set(wikidata.map(r => r.wikidataSource?.item).filter(Boolean));
const related={};
const rows=[];
for (const item of raw) {
  const record=rorOrganization(item);
  if (!record) continue;
  const ids=(item.external_ids || []).filter(x => x.type === 'wikidata').flatMap(x => x.all || []);
  const matches=ids.filter(id => known.has(id));
  if (matches.length) {
    for (const id of matches) (related[id] ||= []).push(record.url);
  } else rows.push(record);
}
if (rows.length < 100000 || new Set(rows.map(r => r.id)).size !== rows.length) throw Error('Incomplete ROR release');
const groups=new Map();
for (const row of rows) {
  if (!groups.has(row.domain)) groups.set(row.domain,[]);
  groups.get(row.domain).push(row);
}
const specs=[];
for (const [domain,members] of groups) {
  members.sort((a,b) => a.id.localeCompare(b.id));
  const file='ror-' + domain + '.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(members)));
  specs.push({id:'ror-' + domain,file,domain,source:'ror',prefix:'ror-' + domain + '-org-'});
}
await replaceSourcePacks('ror',specs);
await writeFile(join(root,'data/ror-wikidata-links.json'),JSON.stringify(related)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),release:metadata.id,
  doi:metadata.doi,source:file.links.self,checksum:file.checksum,license:'CC0-1.0',indexed:rows.length,
  linkedToExistingWikidata:Object.keys(related).length,
  scope:'Active ROR records with a display name, excluding records linked to an existing Wikidata item. Domain assigned from organization types. Website links are not independently checked.',
  domains:Object.fromEntries([...groups].map(([domain,members]) => [domain,members.length]))},null,2)+'\n');
console.log('Indexed ' + rows.length + ' active ROR organizations.');
