import test from 'node:test';
import assert from 'node:assert/strict';
import { earthquakeRecord } from '../src/usgs.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
import { packSearchRow } from '../public/pack-search.js';

test('USGS events retain location, time and pack identity', () => {
  const feature={id:'us123abc',properties:{type:'earthquake',time:1577836800000,mag:5.2,
    place:'Near Tonga',magType:'mb',net:'us'},geometry:{coordinates:[-170,-18,10]}};
  const record=earthquakeRecord(feature);
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'usgs');
  assert.equal(record.pack,'usgs-2020');
  assert.equal(record.usgsSource.depthKm,10);
  assert.equal(packSearchRow(record,{source:'usgs',orderBase:20},2).order,22);
  assert.equal(earthquakeRecord({...feature,properties:{...feature.properties,type:'explosion'}}),null);
});
