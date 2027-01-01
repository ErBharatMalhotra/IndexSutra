import test from 'node:test';
import assert from 'node:assert/strict';
import {nrhpRecord} from '../src/nrhp.js';
import {sourceKind} from '../src/provenance.js';
import {packForResource} from '../public/pack-routing.js';
const row={A:'99000150',C:'Bell House',D:'ALABAMA',E:'Autauga',H:'Listed',J:'0',
  L:'ARCHITECTURE',M:'BUILDING',N:'https://catalog.archives.gov/id/77835700',T:'36203'};
test('indexes public listed properties with reference and date',()=>{
  const r=nrhpRecord(row);
  assert.equal(r.nrhpSource.reference,row.A);
  assert.equal(r.nrhpSource.listedDate,'1999-02-12');
  assert.equal(sourceKind(r),'nrhp');
  assert.match(r.pack,/^nrhp-[a-f0-9]$/);
  const packs=[...'0123456789abcdef'].map(x=>({id:'nrhp-'+x,prefix:'nrhp-property-'}));
  assert.equal(packForResource(r.id,packs).id,r.pack);
  assert.equal(nrhpRecord({...row,N:'https://example.org'}).url,'https://catalog.archives.gov/search?q=99000150');
});
test('excludes restricted, archaeological and removed properties',()=>{
  for(const change of [{J:'1'},{J:''},{H:'Removed'},{L:'ARCHAEOLOGY'},{C:'Prehistoric Site'}])
    assert.equal(nrhpRecord({...row,...change}),null);
});
