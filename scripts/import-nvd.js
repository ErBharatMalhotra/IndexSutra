import { mkdir, readFile, writeFile, rename, stat } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { root } from '../src/catalog.js';
import { nvdItems, nvdRecord } from '../src/nvd.js';
import { replaceSourcePacks } from '../src/pack-registry.js';

const manifestPath=join(root,'data/nvd-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('NVD is within its weekly refresh window.'); process.exit(0);
}
const cache=join(root,'.cache','nvd'); await mkdir(cache,{recursive:true});
const years={}, packs=[];
const finalYear=new Date().getUTCFullYear();
async function request(url) {
  for (let i=0;i<4;i++) {
    try {
      const r=await fetch(url,{signal:AbortSignal.timeout(600000)});
      if (r.ok) return r;
      if (r.status<500 && r.status!==429) throw Error('HTTP '+r.status+' '+url);
    } catch (error) { if (i===3) throw error; }
    await new Promise(r => setTimeout(r,2000*2**i));
  }
  throw Error('NVD request failed: '+url);
}
for (let year=2002;year<=finalYear;year++) {
  const base='https://nvd.nist.gov/feeds/json/cve/2.0/nvdcve-2.0-'+year;
  const meta=await (await request(base+'.meta')).text();
  const sha=/^sha256:([a-f0-9]{64})/im.exec(meta)?.[1]?.toLowerCase();
  const size=Number(/^size:(\d+)/im.exec(meta)?.[1]);
  if (!sha || !Number.isSafeInteger(size) || size<100) throw Error('Invalid NVD metadata '+year);
  const file='nvd-'+year+'.json.gz', output=join(root,'data/indexes',file);
  let exists=false;
  try { exists=(await stat(output)).size>0; } catch (error) { if (error.code!=='ENOENT') throw error; }
  if (exists && previous.years?.[year]?.sha256===sha) {
    years[year]=previous.years[year];
  } else {
    const archive=join(cache,year+'-'+sha+'.json.gz');
    let cached=false;
    try { cached=(await stat(archive)).size>0; } catch (error) { if (error.code!=='ENOENT') throw error; }
    if (!cached) {
      const response=await request(base+'.json.gz');
      await pipeline(Readable.fromWeb(response.body),createWriteStream(archive+'.part'));
      await rename(archive+'.part',archive);
    }
    const hash=createHash('sha256'); let bytes=0, scanned=0;
    const stream=createReadStream(archive).pipe(createGunzip());
    async function* checked() {
      for await (const chunk of stream) { hash.update(chunk); bytes+=chunk.length; yield chunk; }
    }
    const rows=[], ids=new Set();
    for await (const item of nvdItems(checked())) {
      scanned++;
      const row=nvdRecord(item,year);
      if (!row) continue;
      if (ids.has(row.nvdSource.id)) throw Error('Duplicate CVE '+row.nvdSource.id);
      ids.add(row.nvdSource.id); rows.push(row);
    }
    if (bytes!==size || hash.digest('hex')!==sha || !rows.length)
      throw Error('NVD feed failed integrity check '+year);
    rows.sort((a,b) => a.id.localeCompare(b.id));
    await writeFile(output+'.tmp',gzipSync(JSON.stringify(rows)));
    await rename(output+'.tmp',output);
    years[year]={sha256:sha,scanned,indexed:rows.length};
    console.log(year+': '+rows.length+' indexed');
  }
  packs.push({id:'nvd-'+year,file,domain:'security',source:'nvd',prefix:'nvd-cve-'+year+'-'});
}
await replaceSourcePacks('nvd',packs);
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),
  source:'https://nvd.nist.gov/vuln/data-feeds',
  notice:'This product uses data from the NVD API but is not endorsed or certified by the NVD.',
  scope:'Published non-rejected CVE metadata from annual NVD feeds; no exploit content.',
  years},null,2)+'\n');
