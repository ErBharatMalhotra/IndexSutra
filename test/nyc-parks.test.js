import test from 'node:test';
import assert from 'node:assert/strict';
import {nycPark,nycSport} from '../src/nyc-parks.js';
import {sourceKind} from '../src/provenance.js';
test('NYC parks retain source identifiers and exclude retired properties',()=>{
  const row={gispropnum:'B001',signname:'American Playground',borough:'B',retired:false,typecategory:'Playground'};
  const p=nycPark(row);
  assert.equal(sourceKind(p),'nycparks');
  assert.equal(p.nycParkSource.borough,'Brooklyn');
  assert.equal(nycPark({...row,retired:true}),null);
});
test('NYC sports facilities require active status and explicit activity flags',()=>{
  const row={system:'B001-BASKETBALL-1',gispropnum:'B001',borough:'B',featurestatus:'Active',basketball:true,field_number:'01'};
  const s=nycSport(row,new Map([['B001','American Playground']]));
  assert.equal(sourceKind(s),'nycsports');
  assert.deepEqual(s.nycSportSource.activities,['Basketball']);
  assert.equal(nycSport({...row,featurestatus:'Removed'},new Map()),null);
  assert.equal(nycSport({...row,basketball:false},new Map()),null);
});
