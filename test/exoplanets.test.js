import test from 'node:test';
import assert from 'node:assert/strict';
import { exoplanetRecord } from '../src/exoplanets.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
import { resourceBucket } from '../public/resource-buckets.js';

test('NASA planet records preserve provenance and missing measurements', () => {
  const input = {pl_name:'Kepler-22 b',hostname:'Kepler-22',discoverymethod:'Transit',disc_year:2011,pl_rade:2.4};
  const record = exoplanetRecord(input);
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'exoplanets');
  assert.equal(record.exoplanetSource.radiusEarth,2.4);
  assert.equal(record.exoplanetSource.massEarth,null);
  assert.equal(record.virtual,true);
  assert.equal(exoplanetRecord(input).id,record.id);
  assert.match(resourceBucket(record.id),/^[0-9a-f]{2}$/);
  assert.equal(exoplanetRecord({pl_name:'missing host'}),null);
});
