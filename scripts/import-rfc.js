import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root, canonicalUrl } from '../src/catalog.js';
import { parseRfcIndex } from '../src/rfc.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/rfc-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('RFC index is within its weekly refresh window.'); process.exit(0);
}
const response=await fetch('https://www.rfc-editor.org/rfc-index.xml',{signal:AbortSignal.timeout(180000)});
if (!response.ok) throw Error('RFC index HTTP ' + response.status);
const xml=await response.text(), rows=parseRfcIndex(xml);
if (rows.length<9000 || new Set(rows.map(r => r.rfcSource.number)).size !== rows.length) throw Error('Incomplete RFC index');
const groups=new Map();
for (const row of rows) {
  // Canonical RFC information URLs already present in the catalog are
  // excluded by the catalog's uniqueness check.
  canonicalUrl(row.url);
  if (!groups.has(row.domain)) groups.set(row.domain,[]);
  groups.get(row.domain).push(row);
}
const packs=[];
for (const [domain,records] of groups) {
  const file='ietf-rfc-' + domain + '.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(records)));
  packs.push({id:'rfc-' + domain,file,domain,source:'rfc',prefix:'ietf-rfc-' + domain + '-'});
}
await replaceSourcePacks('rfc',packs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.length,
  source:'https://www.rfc-editor.org/rfc-index.xml',sha256:createHash('sha256').update(xml).digest('hex'),
  domains:Object.fromEntries([...groups].map(([domain,records]) => [domain,records.length]))},null,2)+'\n');
console.log('Indexed ' + rows.length + ' RFC bibliographic records.');
