import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {f1Record} from '../src/f1db.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
import {assertSnapshotCount} from '../src/snapshot-guard.js';
const manifestPath=join(root,'data/f1db-manifest.json'),dir=join(root,'.cache/f1db');
let old={};try{old=JSON.parse(await readFile(manifestPath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
await mkdir(dir,{recursive:true});
const env={...process.env,GH_TOKEN:process.env.GITHUB_TOKEN || process.env.GH_TOKEN};
const gh=(...args)=>execFileSync('gh',args,{cwd:root,env,encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const tag=gh('api','repos/f1db/f1db/releases/latest','--jq','.tag_name');
if(!/^v\d{4}\.\d+\.\d+$/.test(tag))throw Error('Invalid F1DB release');
if(old.tag===tag && !process.argv.includes('--force'))process.exit(0);
const revision=gh('api','repos/f1db/f1db/commits/'+tag,'--jq','.sha');
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid F1DB revision');
const tree=JSON.parse(gh('api','repos/f1db/f1db/git/trees/'+revision+'?recursive=1','--jq',
  '{truncated,paths:[.tree[]|select(.path|test("^src/data/(seasons/[0-9]+/races/[^/]+/race[.]yml|circuits/[^/]+[.]yml|constructors/[^/]+[.]yml|drivers/[^/]+[.]yml)$"))|.path]}'));
if(tree.truncated || !tree.paths.length)throw Error('Incomplete F1DB source tree');
const local=process.argv.includes('--local');
if(!local)gh('release','download',tag,'-R','f1db/f1db','--pattern','f1db-sqlite.zip',
  '--pattern','checksums_sha256.txt','--dir',dir,'--clobber');
const zip=join(dir,'f1db-sqlite.zip'),checksums=await readFile(join(dir,'checksums_sha256.txt'),'utf8');
const expected=checksums.match(/^([a-f0-9]{64})\s+\*?f1db-sqlite\.zip\s*$/m)?.[1];
const actual=createHash('sha256').update(await readFile(zip)).digest('hex');
if(!expected || actual!==expected)throw Error('F1DB checksum mismatch');
const data=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-f1db.py',zip],
  {cwd:root,encoding:'utf8',maxBuffer:32*1024*1024,timeout:180000}));
const paths=new Set(tree.paths),rows=[],counts={};
for(const [kind,items] of Object.entries(data)){
  counts[kind]=0;
  for(const item of items){const r=f1Record(kind,item,revision,paths);if(r){rows.push(r);counts[kind]++;}}
}
for(const [kind,minimum] of Object.entries({races:1000,circuits:60,drivers:700,constructors:100}))
  assertSnapshotCount('F1DB '+kind,counts[kind],old.counts?.[kind],minimum);
if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate F1DB records');
rows.sort((a,b)=>a.id.localeCompare(b.id));
await mkdir(join(root,'data/indexes'),{recursive:true});
const file='f1db-sports.json.gz';
await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
await replaceSourcePacks('f1db',[{id:'f1db-sports',file,domain:'sports',source:'f1db',prefix:'f1db-'}]);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),tag,revision,sha256:actual,indexed:rows.length,
  counts,license:'CC-BY-4.0',attribution:'F1DB contributors',source:'https://github.com/f1db/f1db',
  scope:'Selected race, circuit, constructor and driver facts. Reformatted and filtered to records with matching source files.'},null,2)+'\n');
console.log('Indexed '+rows.length+' F1DB records.');
