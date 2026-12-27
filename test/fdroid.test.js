import test from 'node:test';
import assert from 'node:assert/strict';
import {fdroidApp,fdroidId} from '../src/fdroid.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
test('F-Droid metadata is classified without inferring pricing',()=>{
 const pkg={metadata:{name:{'en-US':'Example'},categories:['Games'],license:'GPL-3.0',lastUpdated:1700000000000},
 versions:{a:{manifest:{versionCode:1}},b:{manifest:{versionCode:2,versionName:'2.0',usesSdk:{minSdkVersion:23}}}}};
 const row=fdroidApp('org.example.app',pkg);
 assert.deepEqual(validateResource(row),[]);assert.equal(row.domain,'gaming');assert.equal(row.pricing,'unknown');
 assert.equal(row.fdroidSource.version,'2.0');assert.equal(sourceKind(row),'fdroid');
 assert.equal(fdroidId(row.url),'org.example.app');assert.equal(fdroidApp('../bad',pkg),null);
 assert.equal(fdroidApp('org.example.app',{metadata:pkg.metadata}),null);
});


test('F-Droid packs match the signed snapshot manifest',async()=>{
 const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib');
 const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
 const ids=new Set();
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='fdroid'))
  for(const r of JSON.parse(gunzipSync(readFileSync(new URL('../data/indexes/'+p.file,import.meta.url))))){
   assert.equal(r.domain,p.domain);assert.ok(!ids.has(r.fdroidSource.package));ids.add(r.fdroidSource.package);
  }
 assert.equal(ids.size,read('data/fdroid-manifest.json').indexed);assert.ok(ids.size>=3000);
});
