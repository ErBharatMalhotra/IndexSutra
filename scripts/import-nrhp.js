import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {NRHP_PAGE,nrhpRecord} from '../src/nrhp.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const manifestPath=join(root,'data/nrhp-manifest.json');
let old={};try{old=JSON.parse(await readFile(manifestPath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
async function request(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(180000)});
  if(!response.ok)throw Error('NPS HTTP '+response.status);
  return response;
}
let input=process.argv.find(a=>a.startsWith('--input='))?.slice(8);
let source=process.argv.find(a=>a.startsWith('--source-url='))?.slice(13);
if(!input){
  const page=await (await request(NRHP_PAGE)).text();
  const matches=[...page.matchAll(/href="([^"]*national-register-listed_(\d{8})\.xlsx)"/gi)]
    .sort((a,b)=>b[2].localeCompare(a[2]));
  if(!matches.length)throw Error('NPS listed workbook link missing');
  source=new URL(matches[0][1],NRHP_PAGE).href;
  if(!/^https:\/\/www\.nps\.gov\/subjects\/nationalregister\/upload\/national-register-listed_\d{8}\.xlsx$/.test(source))throw Error('Unexpected NPS workbook URL');
  await mkdir(join(root,'.cache'),{recursive:true});
  input=join(root,'.cache','nrhp-listed.xlsx');
  await writeFile(input,Buffer.from(await (await request(source)).arrayBuffer()));
}
if(!source || !/^https:\/\/www\.nps\.gov\/subjects\/nationalregister\/upload\/national-register-listed_\d{8}\.xlsx$/.test(source))
  throw Error('Official workbook URL required');
const workbookSha256=createHash('sha256').update(await readFile(input)).digest('hex');
if(!process.argv.includes('--force') && old.workbook===source && old.workbookSha256===workbookSha256){
  await writeFile(manifestPath,JSON.stringify({...old,checkedAt:new Date().toISOString()},null,2)+'\n');
  process.exit(0);
}
const raw=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-nrhp.py',input],
  {cwd:root,encoding:'utf8',maxBuffer:128*1024*1024,timeout:300000}));
const excluded=new Set(raw.filter(r=>r.J!=='0' || /archaeolog|archeolog|prehistor/i.test((r.L || '')+' '+(r.C || '')))
  .map(r=>String(r.A || '').toLowerCase()));
const records=new Map();
let repeated=0;
for(const row of raw){
  const r=nrhpRecord(row);
  if(!r || excluded.has(r.nrhpSource.reference.toLowerCase()))continue;
  const previous=records.get(r.id);
  if(previous){
    repeated++;
    // Additional documentation can repeat a property's reference number.
    const score=x=>/additional documentation|boundary (increase|decrease|reduction)/i.test(x.name)?1:0;
    if(score(r)<score(previous) || (score(r)===score(previous) &&
       (r.name.length<previous.name.length || (r.name.length===previous.name.length && r.name.localeCompare(previous.name)<0))))
      records.set(r.id,r);
  }else records.set(r.id,r);
}
if(records.size<50000 || (old.indexed && records.size<old.indexed*0.95))throw Error('Incomplete NRHP snapshot '+records.size);
// Some catalog links cover multiple properties. Use a unique reference search for those rows.
const urls=new Map();
for(const r of records.values())urls.set(r.url,(urls.get(r.url)||0)+1);
for(const r of records.values())if(urls.get(r.url)>1)r.url='https://catalog.archives.gov/search?q='+encodeURIComponent(r.nrhpSource.reference);
const groups=new Map();
for(const r of records.values()){if(!groups.has(r.pack))groups.set(r.pack,[]);groups.get(r.pack).push(r);}
await mkdir(join(root,'data/indexes'),{recursive:true});
const specs=[];
for(const [pack,rows] of groups){
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const file=pack+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id:pack,file,domain:'history',source:'nrhp',prefix:'nrhp-property-'});
}
await replaceSourcePacks('nrhp',specs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),workbook:source,workbookSha256,indexed:records.size,
  reported:raw.length,repeatedReferences:repeated,scope:'Listed public properties only. Restricted addresses and archaeological records excluded. No street addresses or images indexed.',
  credit:'U.S. National Park Service, National Register of Historic Places'},null,2)+'\n');
console.log('Indexed '+records.size+' public National Register properties.');
