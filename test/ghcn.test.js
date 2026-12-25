import test from 'node:test';
import assert from 'node:assert/strict';
import { ghcnInventory, ghcnStation } from '../src/ghcn.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';

test('GHCN inventory combines element ranges without claiming continuous coverage', () => {
  const inventory=ghcnInventory('USW00023183  33.4300 -112.0000 TMAX 1950 2020\nUSW00023183  33.4300 -112.0000 PRCP 1940 2019');
  const line='USW00023183  33.4300 -112.0000  100.0 AZ PHOENIX AIRPORT';
  const record=ghcnStation(line,inventory.get('USW00023183'));
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'ghcn');
  assert.equal(record.ghcnSource.firstYear,1940);
  assert.equal(record.ghcnSource.lastYear,2020);
  assert.deepEqual(record.ghcnSource.elements,['PRCP','TMAX']);
  assert.equal(ghcnStation(line,null),null);
});
