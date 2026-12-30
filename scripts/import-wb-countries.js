import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {worldBankCountry} from '../src/worldbank-countries.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/wb-countries-manifest.json');let old={};
try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh')&&old.checkedAt&&Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
const res=await fetch('https://api.worldbank.org/v2/country?format=json&per_page=400',{signal:AbortSignal.timeout(90000)});
if(!res.ok)throw Error('World Bank HTTP '+res.status);
const [meta,items]=await res.json();
if(!Array.isArray(items)||Number(meta.pages)!==1||items.length!==Number(meta.total)||items.length<250)throw Error('Incomplete World Bank country catalog');
const rows=items.map(worldBankCountry).filter(Boolean);
if(rows.length!==items.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Invalid World Bank country codes');
const specs=[];
for(const domain of ['geography','finance']){
 const group=rows.filter(r=>r.domain===domain),id='wb-countries-'+domain,file=id+'.json.gz';
 if(!group.length)throw Error('Missing country group');
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(group)));
 specs.push({id,file,domain,source:'wbcountries',prefix:'wb-country-',resourceIds:group.map(r=>r.id)});
}
await replaceSourcePacks('wbcountries',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.length,scope:'World Bank countries, economies and aggregate groups. Classifications may change.'},null,2)+'\n');
console.log('Indexed '+rows.length+' World Bank country and economy profiles.');
