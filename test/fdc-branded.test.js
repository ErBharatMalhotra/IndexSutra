import test from 'node:test';
import assert from 'node:assert/strict';
import {brandedFood} from '../src/fdc-branded.js';
import {sourceKind} from '../src/provenance.js';

test('branded food identity is stable for a barcode and market',()=>{
  const row={id:'123',gtin:'00027000612323',country:'United States',brand:'Example',
    title:'Vegetable oil',category:'Oils',modified:'2026-01-01'};
  const a=brandedFood(row),b=brandedFood({...row,id:'456'});
  assert.equal(a.id,b.id);
  assert.notEqual(a.id,brandedFood({...row,country:'Canada'}).id);
  assert.equal(sourceKind(a),'fdcbranded');
  assert.equal(a.fdcBrandedSource.license,'CC0-1.0');
  assert.equal(brandedFood({...row,gtin:''}),null);
});
