import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {PLANETARY_SEARCH,planetaryNames} from '../src/planetary-names.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const manifestPath=join(root,'data/planetary-names-manifest.json');
let previous={};
try {previous=JSON.parse(await readFile(manifestPath,'utf8'));} catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && previous.checkedAt && Date.now()-Date.parse(previous.checkedAt)<30*86400000) process.exit(0);
let html;
const input=process.argv.find(a=>a.startsWith('--input='))?.slice(8);
if(input) html=await readFile(input,'utf8');
else {
  const response=await fetch(PLANETARY_SEARCH,{method:'POST',
    body:new URLSearchParams({System:'',Target:'','Feature Type':'','Feature Name':'','Approval Status':''}),
    signal:AbortSignal.timeout(180000)});
  if(!response.ok)throw Error('Planetary search HTTP '+response.status);
  html=await response.text();
}
const records=planetaryNames(html);
if(records.length<10000 || (previous.indexed && records.length<previous.indexed*0.95)) throw Error('Incomplete planetary gazetteer: '+records.length);
await mkdir(join(root,'data/indexes'),{recursive:true});
const file='planetary-names.json.gz',path=join(root,'data/indexes',file);
await writeFile(path+'.tmp',gzipSync(JSON.stringify(records)));
await rename(path+'.tmp',path);
await replaceSourcePacks('planetarynames',[{id:'planetary-names',file,domain:'astronomy',source:'planetarynames',prefix:'planetary-feature-'}]);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:records.length,
  scope:'IAU-approved named planetary features. Names and factual classification only. USGS Gazetteer of Planetary Nomenclature.',
  source:'https://planetarynames.wr.usgs.gov/',credit:'USGS Astrogeology Science Center and IAU'},null,2)+'\n');
console.log('Indexed '+records.length+' approved planetary features.');
