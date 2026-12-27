import test from 'node:test';
import assert from 'node:assert/strict';
import {wikiPage} from '../src/wikimedia-pages.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
test('Wikimedia pages preserve language, title and source identity',()=>{
 const r=wikiPage('hi','wiktionary',123,'भारत');
 assert.deepEqual(validateResource(r),[]);assert.equal(sourceKind(r),'wikimediapages');
 assert.equal(r.domain,'languages');assert.equal(decodeURIComponent(new URL(r.url).pathname),'/wiki/भारत');
 assert.equal(wikiPage('xx','wiktionary',123,'Example'),null);
 assert.equal(wikiPage('en','wikibooks',0,'Example'),null);
 assert.notEqual(wikiPage('en','wikibooks',123,'A').id,wikiPage('hi','wikibooks',123,'A').id);
});


test('Wikimedia packs match the published snapshot and contain unique page IDs',async()=>{
 const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib');
 const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
 const ids=new Set(),counts={};
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='wikimediapages')){
  for(const r of JSON.parse(gunzipSync(readFileSync(new URL('../data/indexes/'+p.file,import.meta.url))))){
   const s=r.wikiPageSource,key=s.language+s.project+':'+s.pageId;
   assert.ok(!ids.has(key));ids.add(key);assert.equal(r.domain,p.domain);
   counts[s.language+s.project]=(counts[s.language+s.project]||0)+1;
  }
 }
 const manifest=read('data/wikimedia-pages-manifest.json');
 assert.equal(ids.size,manifest.indexed);assert.deepEqual(counts,manifest.counts);
});
