import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {heritageId,heritageRecord} from '../src/unesco-heritage.js';
import {sourceKind} from '../src/provenance.js';
test('UNESCO records retain attribution and validated coordinates',()=>{
 const row=heritageRecord({id_no:'42',name_en:'Example',category:'Natural',date_inscribed:'1990',
   states_names:['India'],geo_point_2d:{lat:20,lon:70}});
 assert.deepEqual(validateResource(row),[]);assert.equal(sourceKind(row),'unescoheritage');
 assert.equal(row.domain,'environment');assert.equal(heritageId(row.url),'42');
 assert.equal(row.unescoHeritageSource.license,'CC BY-SA 4.0');
 assert.equal(heritageRecord({id_no:'42',name_en:'Example',category:'Unknown'}),null);
});
test('UNESCO packs have unique IDs and match manifest',()=>{
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8')),seen=new Set();
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='unescoheritage'))
  for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
   assert.ok(!seen.has(r.unescoHeritageSource.id));seen.add(r.unescoHeritageSource.id);
   assert.equal(r.domain,p.domain);
  }
 assert.equal(seen.size,read('data/unesco-heritage-manifest.json').indexed);assert.ok(seen.size>=1000);
});
