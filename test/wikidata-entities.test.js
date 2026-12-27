import test from 'node:test';
import assert from 'node:assert/strict';
import {wikidataEntity,entityClasses} from '../src/wikidata-entities.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
test('Wikidata entities have explicit classes and provenance',()=>{
 const r=wikidataEntity('Q123','Q7889','Example game');
 assert.deepEqual(validateResource(r),[]);assert.equal(r.domain,'gaming');
 assert.equal(sourceKind(r),'wikidataentities');assert.equal(r.wikidataEntitySource.license,'CC0-1.0');
 assert.equal(wikidataEntity('bad','Q7889','Example'),null);
 assert.equal(wikidataEntity('Q123','Q0','Example'),null);
 assert.equal(new Set(entityClasses.map(c=>c[0])).size,entityClasses.length);
});


test('Wikidata entity packs match the snapshot and deduplicate item IDs',async()=>{
 const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib');
 const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
 const ids=new Set(),domains={};
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='wikidataentities')){
  for(const r of JSON.parse(gunzipSync(readFileSync(new URL('../data/indexes/'+p.file,import.meta.url))))){
   const id=r.wikidataEntitySource.id;assert.ok(!ids.has(id));ids.add(id);
   assert.equal(r.domain,p.domain);domains[r.domain]=(domains[r.domain]||0)+1;
  }
 }
 const m=read('data/wikidata-entities-manifest.json');
 assert.equal(ids.size,m.indexed);assert.deepEqual(domains,m.domains);
 const {DOMAINS}=await import('../src/catalog.js');
 for(const domain of Object.keys(DOMAINS))assert.ok(domains[domain]>0,domain);
});
