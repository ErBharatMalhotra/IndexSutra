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
