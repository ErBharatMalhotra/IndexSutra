import {readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {godotAssetId,godotRecord} from '../src/godot-assets.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/godot-assets-manifest.json');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
let previous={};try {previous=await read(path);}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<7*86400000){
  console.log('Godot assets are within their weekly refresh window.');process.exit(0);
}
const registry=await read(join(root,'data/pack-registry.json'));
const old=registry.filter(p=>p.source==='godotassets'), prior=new Map(), existing=new Set();
for(const p of old)for(const row of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))))
  prior.set(row.godotAssetSource.id,row.domain);
const oldFiles=new Set(old.map(p=>p.file));
for(const dir of ['data/resources','data/indexes'])for(const file of await readdir(join(root,dir))){
  if(!/\.json(?:\.gz)?$/.test(file) || dir==='data/indexes' && oldFiles.has(file))continue;
  const bytes=await readFile(join(root,dir,file));
  const parsed=JSON.parse(file.endsWith('.gz')?gunzipSync(bytes):bytes);
  for(const row of Array.isArray(parsed)?parsed:[parsed]){const id=godotAssetId(row.url);if(id)existing.add(id);}
}
const groups=new Map(), ids=new Set(), counts={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(url){
  for(let attempt=0;attempt<6;attempt++){
    let response;
    try{response=await fetch(url,{signal:AbortSignal.timeout(60000)});}catch(e){if(attempt===5)throw e;}
    if(response?.ok)return response.json();
    if(response && ![429,500,502,503,504].includes(response.status))throw Error('Godot HTTP '+response.status);
    await sleep(Math.min(60000,Math.max(Number(response?.headers.get('retry-after'))*1000 || 0,1500*2**attempt)));
  }
  throw Error('Godot request failed');
}
for(const version of ['4.7','4.6','4.5','4.4','4.3','4.2','4.1','4.0','3.6','3.5','3.4','3.3','3.2','3.1','3.0','2.1','2.0'])
  for(const kind of ['addon','project']){
    let pages=1, seen=0, total=0;
    for(let page=0;page<pages;page++){
      const url=new URL('https://godotengine.org/asset-library/api/asset');
      url.search=new URLSearchParams({godot_version:version,type:kind,max_results:'500',page:String(page)});
      const body=await request(url);
      if(!Array.isArray(body.result) || !Number.isInteger(body.total_items) || !Number.isInteger(body.pages) ||
         body.pages>100 || body.page!==page)throw Error('Invalid Godot page '+version+' '+kind);
      pages=body.pages;total=body.total_items;seen+=body.result.length;
      for(const item of body.result){
        const id=String(item.asset_id || '');
        if(ids.has(id) || existing.has(id))continue;
        const row=godotRecord(item,kind,prior.get(id));if(!row)continue;
        ids.add(id);if(!groups.has(row.domain))groups.set(row.domain,[]);
        groups.get(row.domain).push(row);
      }
      await sleep(250);
    }
    if(seen!==total)throw Error('Incomplete Godot pages '+version+' '+kind+' '+seen+'/'+total);
    counts[version+' '+kind]=total;
  }
if(ids.size<3000 || groups.size<3)throw Error('Incomplete Godot catalog');
const specs=[],domains={};
for(const [domain,rows] of groups){
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const id='godot-'+domain,file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'godotassets',prefix:id+'-'});domains[domain]=rows.length;
}
await replaceSourcePacks('godotassets',specs);
for(const p of old)if(!specs.some(s=>s.file===p.file) && /^godot-[a-z0-9-]+\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,domains,counts,
  source:'https://github.com/godotengine/godot-asset-library/blob/master/API.md',
  scope:'Public Godot Asset Library addons and projects across listed engine versions. Metadata only; license and compatibility are source-declared.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Godot assets across '+groups.size+' domains.');
