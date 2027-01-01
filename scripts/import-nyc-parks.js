import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {nycPark,nycSport,PARK_FIELDS,SPORT_FIELDS} from '../src/nyc-parks.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
import {assertSnapshotCount} from '../src/snapshot-guard.js';
const path=join(root,'data/nyc-parks-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
async function request(url){
  for(let attempt=0;attempt<4;attempt++){
    try{const r=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('NYC Open Data HTTP '+r.status);return await r.json();}
    catch(e){if(attempt===3)throw e;await new Promise(r=>setTimeout(r,2000*2**attempt));}
  }
}
async function snapshot(dataset,fields,input){
  if(input)return JSON.parse(await readFile(input,'utf8'));
  const base='https://data.cityofnewyork.us/resource/'+dataset+'.json';
  const countUrl=new URL(base);countUrl.searchParams.set('$select','count(*)');
  const count=Number((await request(countUrl))[0]?.count);
  if(!Number.isSafeInteger(count) || count<1 || count>50000)throw Error('Unexpected NYC dataset count');
  const url=new URL(base);url.searchParams.set('$select',fields);url.searchParams.set('$limit','50000');url.searchParams.set('$order',fields.split(',').includes('system')?'system':'gispropnum');
  const rows=await request(url);
  if(!Array.isArray(rows) || rows.length!==count)throw Error('Incomplete NYC dataset '+dataset);
  return rows;
}
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
const parks=await snapshot('enfh-gkve',PARK_FIELDS,arg('parks'));
const facilities=await snapshot('qnem-b8re',SPORT_FIELDS,arg('sports'));
const parkRows=parks.map(nycPark).filter(Boolean),names=new Map(parkRows.map(p=>[p.nycParkSource.id,p.name]));
const counts=new Map();for(const row of facilities){const key=String(row.system || '');counts.set(key,(counts.get(key)||0)+1);}
const sportRows=facilities.filter(r=>counts.get(String(r.system || ''))===1).map(r=>nycSport(r,names)).filter(Boolean);
assertSnapshotCount('NYC parks',parkRows.length,old.indexed,1000);
assertSnapshotCount('NYC athletics',sportRows.length,old.sportsIndexed,3000);
if(new Set(parkRows.map(r=>r.id)).size!==parkRows.length ||
   new Set(sportRows.map(r=>r.id)).size!==sportRows.length)throw Error('Incomplete or duplicate NYC records');
await mkdir(join(root,'data/indexes'),{recursive:true});
for(const [source,pack,domain,rows,prefix] of [
  ['nycparks','nyc-parks','lifestyle',parkRows,'nyc-park-'],
  ['nycsports','nyc-athletics','sports',sportRows,'nyc-athletic-']]){
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const file=pack+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  await replaceSourcePacks(source,[{id:pack,file,domain,source,prefix}]);
}
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:parkRows.length,
  sportsIndexed:sportRows.length,reportedParks:parks.length,reportedFacilities:facilities.length,
  scope:'NYC Parks property inventory and active athletic facilities with unambiguous system IDs. Check NYC Parks for access and permits.',
  source:'NYC Open Data, Department of Parks and Recreation'},null,2)+'\n');
console.log('Indexed '+parkRows.length+' NYC parks properties and '+sportRows.length+' athletic facilities.');
