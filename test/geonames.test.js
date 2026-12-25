import test from 'node:test';
import assert from 'node:assert/strict';
import { geoNamesRecord } from '../src/geonames.js';
import { validateResource, searchCatalog } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
import { resourcePage } from '../src/static-pages.js';
test('GeoNames records preserve coordinates, aliases and attribution', () => {
  const fields=['1273294','New Delhi','New Delhi','Nayi Dilli','28.6358','77.2245','P','PPLC','IN','','07','','','','1000000','','','Asia/Kolkata','2024-01-01'];
  const record=geoNamesRecord(fields.join('\t'),new Map([['IN','India']]));
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'geonames');
  assert.equal(record.geoNamesSource.latitude,28.6358);
  assert.equal(searchCatalog([record],{q:'Nayi Dilli'})[0],record);
  assert.match(resourcePage(record,[]),/CC BY 4.0/);
  fields[4]='999';
  assert.equal(geoNamesRecord(fields.join('\t'),new Map()),null);
});
