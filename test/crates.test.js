import test from 'node:test';import assert from 'node:assert/strict';
import{crateRecord}from'../src/crates.js';import{validateResource}from'../src/catalog.js';
import{sourceKind}from'../src/provenance.js';
test('Rust crate records retain declared version, categories and license',()=>{
 const r=crateRecord({id:42,name:'example-crate',version:'1.2.3',license:'MIT OR Apache-2.0',categories:['cryptography']});
 assert.deepEqual(validateResource(r),[]);assert.equal(r.domain,'security');assert.equal(sourceKind(r),'crates');
 assert.equal(r.crateSource.license,'MIT OR Apache-2.0');assert.equal(crateRecord({id:1,name:'../bad'}),null);
});
test('Crate packs match the registry snapshot',async()=>{
 const{readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib');
 const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
 const ids=new Set(),domains={};
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='crates'))
  for(const r of JSON.parse(gunzipSync(readFileSync(new URL('../data/indexes/'+p.file,import.meta.url))))){
   assert.ok(!ids.has(r.crateSource.id));ids.add(r.crateSource.id);
   assert.equal(r.domain,p.domain);domains[r.domain]=(domains[r.domain]||0)+1;
  }
 const m=read('data/crates-manifest.json');assert.equal(ids.size,m.indexed);assert.deepEqual(domains,m.domains);
});


test('crate search includes all declared categories and license',async()=>{
 const {searchableText}=await import('../public/pack-filter.js');
 const r=crateRecord({id:42,name:'example',version:'1.0.0',license:'MIT OR Apache-2.0',
  categories:['graphics','gui','rendering','localization']});
 const text=searchableText(r);
 assert.ok(text.includes('localization'));
 assert.ok(text.includes('apache-2.0'));
});

test('registry license evidence counts declarations without certifying them',async()=>{
 const {qualityReport}=await import('../src/quality-report.js');
 const report=qualityReport([{domain:'development',crateSource:{license:'MIT'}},
  {domain:'development',crateSource:{license:''}},{domain:'mobile',fdroidSource:{license:'GPL-3.0'}}]);
 assert.equal(report.total.registryDeclaredLicenses,2);
 assert.equal(report.domains.development.registryDeclaredLicenses,1);
});
