import {readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {root} from '../src/catalog.js';
import {fdroidApp,fdroidId} from '../src/fdroid.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const read=async p=>JSON.parse(await readFile(join(root,p),'utf8'));
const manifestPath=join(root,'data/fdroid-manifest.json');
let previous={};try{previous=JSON.parse(await readFile(manifestPath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
 console.log('F-Droid is within its weekly refresh window.');process.exit(0);
}
execFileSync(process.execPath,['scripts/fetch-fdroid.js'],{cwd:root,stdio:'inherit'});
const entry=await read('.cache/fdroid/verified-entry.json'),index=await read('.cache/fdroid/index-v2.json');
const registry=await read('data/pack-registry.json'),old=registry.filter(p=>p.source==='fdroid');
const oldFiles=new Set(old.map(p=>p.file)),existing=new Set();
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
 if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
 const b=await readFile(join(root,dir,file)),rows=JSON.parse(file.endsWith('.gz')?gunzipSync(b):b);
 for(const row of Array.isArray(rows)?rows:[rows]){const id=fdroidId(row.url);if(id)existing.add(id);}
}
const groups=new Map();let count=0;
for(const [id,pkg] of Object.entries(index.packages)){
 const row=fdroidApp(id,pkg);if(!row || existing.has(id.toLowerCase()))continue;
 if(!groups.has(row.domain))groups.set(row.domain,[]);
 groups.get(row.domain).push(row);count++;
}
if(count<3000)throw Error('Incomplete F-Droid catalog');
const specs=[],domains={};
for(const [domain,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const id='fdroid-'+domain,file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain,source:'fdroid',prefix:id+'-'});domains[domain]=rows.length;
}
await replaceSourcePacks('fdroid',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^fdroid-[a-z0-9-]+\.json\.gz$/.test(p.file))
 await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:count,domains,
 indexSha256:entry.index.sha256,repositoryTimestamp:entry.timestamp,
 signingKeyFingerprint:'43238D512C1E5EB2D6569F4A3AFBF5523418B82E0A3ED1552770ABB9A9C9CCAB',
 scope:'Official F-Droid repository application metadata only; app licenses vary. Pricing is not inferred.'},null,2)+'\n');
console.log('Indexed '+count+' F-Droid apps across '+groups.size+' domains.');

