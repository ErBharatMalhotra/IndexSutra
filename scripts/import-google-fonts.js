import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {googleFontFamily,fontSlug,FONT_LICENSES} from '../src/google-fonts.js';
import {replaceSourcePacks} from '../src/pack-registry.js';

const path=join(root,'data/google-fonts-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const headers={'User-Agent':'IndexSutra','Accept':'application/vnd.github+json'};
if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
async function get(url,opts={}) {
 for(let i=0;i<4;i++){
  try{const r=await fetch(url,{...opts,signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('HTTP '+r.status+' '+url);return await r.json();}
  catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,2000*2**i));}
 }
}
const api='https://api.github.com/repos/google/fonts';
const commit=await get(api+'/commits/main',{headers}),revision=commit.sha;
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid Google Fonts revision');
const tree=await get(api+'/git/trees/'+revision,{headers});
const metadata=await get('https://fonts.google.com/metadata/fonts');
const names=new Map();
for(const m of metadata.familyMetadataList || []){
 const slug=fontSlug(m.family);
 if(names.has(slug))names.set(slug,null);else names.set(slug,m);
}
const groups=new Map(),ids=new Set();
for(const license of Object.keys(FONT_LICENSES)){
 const dir=tree.tree.find(x=>x.path===license && x.type==='tree');
 if(!dir)throw Error('Missing font license tree '+license);
 const subtree=await get(dir.url+'?recursive=1',{headers});
 if(subtree.truncated)throw Error('Truncated font tree '+license);
 const files=new Set(subtree.tree.filter(x=>x.type==='blob').map(x=>x.path));
 const licenseFile=({ofl:'OFL.txt',apache:'LICENSE.txt',ufl:'UFL.txt'})[license];
 for(const file of files){
  const match=/^([a-z0-9]+)\/METADATA\.pb$/.exec(file);
  if(!match || !files.has(match[1]+'/'+licenseFile))continue;
  const row=googleFontFamily(names.get(match[1]),license,match[1],revision,licenseFile);
  if(!row)continue;
  if(ids.has(row.id))throw Error('Duplicate Google Fonts ID');
  ids.add(row.id);if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);
 }
}
if(ids.size<1400)throw Error('Incomplete Google Fonts snapshot: '+ids.size);
await mkdir(join(root,'data/indexes'),{recursive:true});
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const previous=registry.filter(p=>p.source==='googlefonts'),specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz',target=join(root,'data/indexes',file);
 await writeFile(target+'.tmp',gzipSync(JSON.stringify(rows)));await rename(target+'.tmp',target);
 specs.push({id,file,domain:'design',source:'googlefonts',prefix:id+'-'});
}
await replaceSourcePacks('googlefonts',specs);
for(const p of previous)if(!groups.has(p.id) && /^google-fonts-[a-f0-9]\.json\.gz$/.test(p.file))await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),revision,indexed:ids.size,
 scope:'Open-source Google Fonts families matched to official family metadata and a license file in the pinned repository. Ambiguous or unmatched names are excluded.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Google Fonts families.');
