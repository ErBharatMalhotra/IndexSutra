import test from 'node:test';
import assert from 'node:assert/strict';
import { metRecord, metRank } from '../src/met-collection.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
test('Met records require public-domain flag and stable object IDs', () => {
  const row = {'Object ID':'123','Is Public Domain':'True',Title:'Example',Department:'Drawings', 'Object Date':'1900'};
  const record = metRecord(row);
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'met');
  assert.equal(record.url,'https://www.metmuseum.org/art/collection/search/123');
  assert.equal(metRecord({...row,'Is Public Domain':'False'}),null);
  assert.equal(metRank('123'),metRank('123'));
});
