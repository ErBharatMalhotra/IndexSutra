import { readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { root } from '../src/catalog.js';
import { addonCategories, addonRecord, addonSlug } from '../src/mozilla-addons.js';
import { replaceSourcePacks } from '../src/pack-registry.js';
const path=join(root,'data/mozilla-addons-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(path,'utf8')); } catch (error) { if (error.code!=='ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt)<7*86400000) {
  console.log('Mozilla add-ons are within their weekly refresh window.'); process.exit(0);
}
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const old=registry.filter(p=>p.source==='mozillaaddons'), prior=new Map();
for (const p of old) for (const row of JSON.parse(gunzipSync(await readFile(join(root,'data/indexes',p.file)))))
  prior.set(row.mozillaAddonSource.id,row.domain);
const existing=new Set();
for (const dir of ['data/resources','data/indexes']) for (const file of await readdir(join(root,dir))) {
  if (!/\.json(?:\.gz)?$/.test(file) || (dir==='data/indexes' && old.some(p=>p.file===file))) continue;
  const bytes=await readFile(join(root,dir,file));
  const parsed=JSON.parse(file.endsWith('.gz') ? gunzipSync(bytes) : bytes);
  for (const row of Array.isArray(parsed) ? parsed : [parsed]) {
    const slug=addonSlug(row.url); if (slug) existing.add(slug);
  }
}
const groups=new Map(), ids=new Set(), counts={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for (const category of addonCategories) {
  counts[category]={};
  for (let page=1;page<=10;page++) {
    const url=new URL('https://addons.mozilla.org/api/v5/addons/search/');
    url.search=new URLSearchParams({app:'firefox',type:'extension',category,sort:'users',
      page:String(page),page_size:'50',lang:'en-US'});
    let response;
    for (let attempt=0;attempt<5;attempt++) {
      response=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if (response.ok || ![429,500,502,503,504].includes(response.status)) break;
      await sleep(Math.min(60000,Math.max(Number(response.headers.get('retry-after'))*1000 || 0,3000*2**attempt)));
    }
    if (!response?.ok) throw Error(category+': Mozilla HTTP '+response?.status);
    const body=await response.json();
    if (!Array.isArray(body.results)) throw Error('Invalid Mozilla response');
    counts[category].reported=body.count;
    for (const item of body.results) {
      const row=addonRecord(item,category,prior.get(item.id));
      if (!row || ids.has(item.id) || existing.has(row.mozillaAddonSource.slug)) continue;
      ids.add(item.id);
      if (!groups.has(row.domain)) groups.set(row.domain,[]);
      groups.get(row.domain).push(row);
    }
    if (!body.next) break;
    await sleep(500);
  }
}
if (ids.size<1000 || groups.size<8) throw Error('Incomplete Mozilla add-on catalog');
const specs=[],domains={};
for (const [domain,rows] of groups) {
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const id='amo-'+domain,file=id+'.json.gz';
  await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
  specs.push({id,file,domain,source:'mozillaaddons',prefix:id+'-'}); domains[domain]=rows.length;
}
await replaceSourcePacks('mozillaaddons',specs);
for (const p of old) if (!specs.some(s=>s.file===p.file) && /^amo-[a-z0-9-]+\.json\.gz$/.test(p.file))
  await rm(join(root,'data/indexes',p.file),{force:true});
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:ids.size,domains,categories:counts,
  source:'https://mozilla.github.io/addons-server/topics/api/addons/',
  scope:'Public Firefox extensions, up to 500 per category sorted by users. Excludes experimental and disabled listings. Metadata only; licenses vary.'},null,2)+'\n');
console.log('Indexed '+ids.size+' Mozilla extensions across '+groups.size+' domains.');
