import test from 'node:test';
import assert from 'node:assert/strict';
import { resourceIdentifiers } from '../public/resource-identifiers.js';
import { createPackFilter, packMayMatch, searchableText } from '../public/pack-filter.js';
import { packSearchRow } from '../public/pack-search.js';
import { searchCatalog } from '../src/catalog.js';
test('identifiers are searchable consistently in packed and API results', () => {
  const row={id:'example-paper',name:'Example',summary:'Research',type:'paper',domain:'science',
    tags:[],crossrefSource:{doi:'10.1234/Example.42'}};
  const packed=packSearchRow(row,{orderBase:0,source:'crossref'},0);
  assert.deepEqual(resourceIdentifiers(packed),['10.1234/Example.42']);
  assert.equal(searchableText(row),searchableText(packed));
  assert.ok(packMayMatch(createPackFilter([row]),'10.1234/Example.42'));
  assert.equal(searchCatalog([row],{q:'10.1234/Example.42'})[0].id,row.id);
  assert.equal(searchCatalog([row],{q:'example-paper'})[0].id,row.id);
});
test('biomedical and airport identifiers survive packed search projection', () => {
  for (const [metadata,identifier] of [
    [{uniprotSource:{accession:'P04637'}},'P04637'],
    [{meshSource:{ui:'D000001'}},'D000001'],
    [{nvdSource:{id:'CVE-2024-3094'}},'CVE-2024-3094'],
    [{airportSource:{iata:'LHR',icao:'EGLL'}},'LHR']
  ]) {
    const row={id:'example',name:'Example',summary:'Reference',type:'reference',tags:[],...metadata};
    const packed=packSearchRow(row,{orderBase:0,source:'test'},0);
    assert.ok(resourceIdentifiers(packed).includes(identifier));
    assert.ok(packMayMatch(createPackFilter([row]),identifier));
    assert.equal(searchCatalog([packed],{q:identifier})[0].id,'example');
  }
});

test('recent collection identifiers survive packed search projection', () => {
  for (const [metadata,identifier] of [
    [{f1dbSource:{identifier:'1172',kind:'races'}},'1172'],
    [{ngaSource:{id:'33',uuid:'example-uuid',artist:'Grifo di Tancredi'}},'example-uuid'],
    [{nrhpSource:{reference:'99000150',state:'ALABAMA'}},'99000150'],
    [{nycSportSource:{id:'B001-BASKETBALL-1',activities:['Basketball']}},'B001-BASKETBALL-1']
  ]) {
    const row={id:'example',name:'Example',summary:'Reference',type:'reference',tags:[],...metadata};
    const packed=packSearchRow(row,{orderBase:0,source:'test'},0);
    assert.ok(resourceIdentifiers(packed).includes(identifier));
    assert.ok(packMayMatch(createPackFilter([row]),identifier));
    assert.equal(searchCatalog([packed],{q:identifier})[0].id,'example');
  }
});
