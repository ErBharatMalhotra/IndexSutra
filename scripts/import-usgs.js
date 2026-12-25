import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { earthquakeRecord } from '../src/usgs.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const manifestPath=join(root,'data/usgs-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<30*86400000) {
  console.log('USGS archive is within its monthly refresh window.'); process.exit(0);
}
const packs=[], output=[];
async function query(start,end) {
  const url=new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
  for (const [k,v] of Object.entries({format:'geojson',starttime:start,endtime:end,
    minmagnitude:4.5,eventtype:'earthquake',limit:20000})) url.searchParams.set(k,v);
  for (let attempt=0;attempt<4;attempt++) {
    try {
      const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
      if (response.ok) {
        const data=await response.json();
        const countUrl=new URL(url); countUrl.pathname='/fdsnws/event/1/count';
        countUrl.searchParams.delete('format'); countUrl.searchParams.delete('limit');
        const countResponse=await fetch(countUrl,{signal:AbortSignal.timeout(120000)});
        if (!countResponse.ok) throw Error('USGS count HTTP ' + countResponse.status);
        data.expectedCount=Number(await countResponse.text());
        return data;
      }
      if (response.status!==429 && response.status<500) throw Error('USGS HTTP ' + response.status);
    } catch (error) { if (attempt===3) throw error; }
    await new Promise(r => setTimeout(r,2000*2**attempt));
  }
  throw Error('USGS retry limit reached');
}
for (let year=2000;year<=2024;year++) {
  const data=await query(year+'-01-01',(year+1)+'-01-01');
  if (!Array.isArray(data.features) || data.features.length>=20000 ||
      data.expectedCount !== data.features.length) throw Error('Incomplete USGS year ' + year);
  const records=data.features.map(earthquakeRecord).filter(e => e && e.pack === 'usgs-' + year);
  if (!records.length || new Set(records.map(e => e.id)).size !== records.length) throw Error('Invalid USGS year ' + year);
  records.sort((a,b) => a.id.localeCompare(b.id));
  const raw=JSON.stringify(records), file='usgs-' + year + '.json.gz';
  output.push({file,bytes:gzipSync(raw)});
  packs.push({id:'usgs-' + year,file,domain:'geology',source:'usgs',prefix:'usgs-earthquake-' + year + '-'});
  console.log(year + ': ' + records.length);
  await new Promise(r => setTimeout(r,300));
}
for (const item of output) await writeFile(join(root,'data/indexes',item.file),item.bytes);
await replaceSourcePacks('usgs',packs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),startYear:2000,endYear:2024,
  minimumMagnitude:4.5,source:'https://earthquake.usgs.gov/fdsnws/event/1/',
  packs:output.map(p => ({file:p.file,sha256:createHash('sha256').update(p.bytes).digest('hex')}))},null,2)+'\n');
