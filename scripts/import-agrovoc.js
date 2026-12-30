import {readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {agrovocConcept} from '../src/agrovoc.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const path=join(root,'data/agrovoc-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
execFileSync(process.platform==='win32'?'python':'python3',
  ['scripts/extract-agrovoc.py',...(process.argv.includes('--use-cached')?['--use-cached']:[])],{cwd:root,stdio:'inherit'});
const snapshot=await read('.cache/agrovoc/snapshot.json');
if(old.sha256===snapshot.sha256){console.log('AGROVOC unchanged.');process.exit(0);}
const labels=await read('.cache/agrovoc/labels.json'),groups=new Map();
for(const [id,terms] of Object.entries(labels)){
  const row=agrovocConcept(id,terms);if(!row)throw Error('Invalid AGROVOC concept');
  if(!groups.has(row.pack))groups.set(row.pack,[]);
  groups.get(row.pack).push(row);
}
if(groups.size!==64 || Object.keys(labels).length!==snapshot.concepts)throw Error('Incomplete AGROVOC snapshot');
const registry=await read('data/pack-registry.json'),previous=registry.filter(p=>p.source==='agrovoc'),specs=[];
for(const [id,rows] of groups){
  rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain:'agriculture',source:'agrovoc',prefix:id+'-'});
}
await replaceSourcePacks('agrovoc',specs);
for(const p of previous)if(!specs.some(s=>s.file===p.file) && /^agrovoc-[a-f0-9]{2}\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({...snapshot,checkedAt:new Date().toISOString(),license:'CC-BY-IGO-3.0',
  scope:'English-labeled AGROVOC concepts with preferred labels in six FAO languages. Metadata adapted from FAO.'},null,2)+'\n');
console.log('Indexed '+snapshot.concepts+' AGROVOC concepts.');
