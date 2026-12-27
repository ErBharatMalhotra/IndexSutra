import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {usCodeIdentifier,usCodeSection} from '../src/uscode.js';
import {sourceKind} from '../src/provenance.js';
test('US Code sections retain official identifiers and release evidence',()=>{
 const r=usCodeSection({title:'1',section:'1',heading:'Words denoting number',identifier:'/us/usc/t1/s1'},'119-162');
 assert.deepEqual(validateResource(r),[]);assert.equal(sourceKind(r),'uscode');
 assert.equal(usCodeIdentifier(r.url),'/us/usc/t1/s1');
 assert.equal(usCodeSection({title:'1',section:'1',heading:'Example',identifier:'/us/usc/t1/s2'},'x'),null);
});
test('US Code packs match the release manifest',()=>{
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8')),ids=new Set();
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='uscode'))
  for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
   const id=r.usCodeSource.identifier;assert.ok(!ids.has(id));ids.add(id);
   assert.equal(usCodeIdentifier(r.url),id);assert.ok(r.id.startsWith(p.prefix));
  }
 assert.equal(ids.size,read('data/uscode-manifest.json').indexed);assert.ok(ids.size>=20000);
});
