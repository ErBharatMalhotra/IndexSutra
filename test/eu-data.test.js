import test from 'node:test';
import assert from 'node:assert/strict';
import { euDataRecord } from '../src/eu-data.js';
import { sourceKind } from '../src/provenance.js';
import { validateResource } from '../src/catalog.js';

test('EU catalog preserves dataset identity and scopes claims to metadata', () => {
  const binding = {d:{value:'http://data.europa.eu/88u/dataset/example-123'},
    title:{value:'Machine learning datasets'}};
  const record = euDataRecord(binding,'TECH');
  assert.deepEqual(validateResource(record),[]);
  assert.equal(record.domain,'ai');
  assert.equal(record.url,'https://data.europa.eu/88u/dataset/example-123');
  assert.equal(sourceKind(record),'eudata');
  assert.equal(euDataRecord({...binding,d:{value:'https://example.com/evil'}},'TECH'),null);
  assert.equal(euDataRecord(binding,'UNKNOWN'),null);
});
