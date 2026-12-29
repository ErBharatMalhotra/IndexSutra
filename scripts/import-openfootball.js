import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {footballDataset} from '../src/openfootball.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/openfootball-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const snapshot=JSON.parse(execFileSync('python',['scripts/extract-openfootball.py'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}));
const rows=snapshot.rows.map(footballDataset).filter(Boolean).sort((a,b)=>a.id.localeCompare(b.id));
if(rows.length<100 || new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Incomplete or duplicate OpenFootball snapshot');
const file='openfootball-sports.json.gz';
await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('openfootball',[{id:'openfootball-sports',file,domain:'sports',source:'openfootball',prefix:'openfootball-sports-'}]);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),commit:snapshot.commit,indexed:rows.length,
 scope:'League-season JSON files with at least one fixture. Public-domain declaration by OpenFootball; match rows are not copied.'},null,2)+'\n');
console.log('Indexed '+rows.length+' OpenFootball league-season datasets.');
