import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {ngaArtwork} from '../src/nga.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
import {assertSnapshotCount} from '../src/snapshot-guard.js';
const manifestPath=join(root,'data/nga-manifest.json');
let old={};try{old=JSON.parse(await readFile(manifestPath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
async function request(url,headers={}){
  const r=await fetch(url,{headers,signal:AbortSignal.timeout(180000)});
  if(!r.ok)throw Error('NGA source HTTP '+r.status);
  return r;
}
let revision=process.argv.find(a=>a.startsWith('--revision='))?.slice(11);
let input=process.argv.find(a=>a.startsWith('--input='))?.slice(8);
if(!revision){
  const headers=process.env.GITHUB_TOKEN?{Authorization:'Bearer '+process.env.GITHUB_TOKEN}:{};
  revision=(await (await request('https://api.github.com/repos/NationalGalleryOfArt/opendata/commits/main',headers)).json()).sha;
}
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid NGA revision');
if(old.revision===revision && !process.argv.includes('--force'))process.exit(0);
const base='https://raw.githubusercontent.com/NationalGalleryOfArt/opendata/'+revision+'/';
const license=await (await request(base+'LICENSE')).text();
if(!/CC0|Creative Commons.*Zero/i.test(license))throw Error('NGA CC0 license not confirmed');
if(!input){
  await mkdir(join(root,'.cache'),{recursive:true});
  input=join(root,'.cache','nga-objects.csv');
  await writeFile(input,Buffer.from(await (await request(base+'data/objects.csv')).arrayBuffer()));
}
const raw=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-nga.py',input],
  {cwd:root,encoding:'utf8',maxBuffer:128*1024*1024,timeout:300000}));
const groups=new Map(),ids=new Set();
for(const row of raw){
  const r=ngaArtwork(row,revision);
  if(!r)continue;
  if(ids.has(r.id))throw Error('Duplicate NGA object '+r.id);
  ids.add(r.id);
  if(!groups.has(r.pack))groups.set(r.pack,[]);
  groups.get(r.pack).push(r);
}
assertSnapshotCount('NGA collection',ids.size,old.indexed,100000);
await mkdir(join(root,'data/indexes'),{recursive:true});
const specs=[];
for(const [pack,rows] of groups){
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const file=pack+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:pack,file,domain:'arts',source:'nga',prefix:'nga-art-'});
}
await replaceSourcePacks('nga',specs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),revision,indexed:ids.size,
  reported:raw.length,license:'CC0-1.0',source:'https://github.com/NationalGalleryOfArt/opendata',
  scope:'Accessioned non-virtual objects. Collection metadata only, no images or image rights claims.'},null,2)+'\n');
console.log('Indexed '+ids.size+' NGA collection records.');
