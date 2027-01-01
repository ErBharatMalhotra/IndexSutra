import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {NIST_CATALOG_PATH,nistControls} from '../src/nist-controls.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
import {assertSnapshotCount} from '../src/snapshot-guard.js';
const path=join(root,'data/nist-controls-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const headers={'User-Agent':'IndexSutra-catalog/1.0','Accept':'application/vnd.github+json'};
if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
const ref=await fetch('https://api.github.com/repos/usnistgov/oscal-content/commits/main',{headers,signal:AbortSignal.timeout(60000)});
if(!ref.ok)throw Error('NIST revision HTTP '+ref.status);
const revision=(await ref.json()).sha;
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid NIST revision');
if(process.argv.includes('--refresh') && old.revision===revision){
 await writeFile(path,JSON.stringify({...old,checkedAt:new Date().toISOString()},null,2)+'\n');process.exit(0);
}
const response=await fetch('https://raw.githubusercontent.com/usnistgov/oscal-content/'+revision+'/'+NIST_CATALOG_PATH,
 {signal:AbortSignal.timeout(180000)});
if(!response.ok)throw Error('NIST catalog HTTP '+response.status);
const bytes=Buffer.from(await response.arrayBuffer());
if(bytes.length>50*1024*1024)throw Error('NIST catalog too large');
const catalog=JSON.parse(bytes).catalog,rows=nistControls(catalog,revision);
assertSnapshotCount('NIST controls',rows.length,old.indexed,800);
if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate NIST control ID');
const file='nist-800-53-controls.json.gz';
await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('nistcontrols',[{id:'nist-800-53-controls',file,domain:'security',source:'nistcontrols',prefix:'nist-800-53-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),revision,version:catalog.metadata.version,
 sha256:createHash('sha256').update(bytes).digest('hex'),indexed:rows.length,license:'CC0',
 source:'https://github.com/usnistgov/oscal-content',scope:'Control and enhancement identifiers, titles and family metadata only.'},null,2)+'\n');
console.log('Indexed '+rows.length+' NIST controls.');
