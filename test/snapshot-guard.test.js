import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSnapshotCount} from '../src/snapshot-guard.js';
test('snapshot guard rejects major losses even above absolute minimum',()=>{
  assert.doesNotThrow(()=>assertSnapshotCount('parks',1980,1986,1000));
  assert.throws(()=>assertSnapshotCount('parks',1100,1986,1000));
  assert.throws(()=>assertSnapshotCount('parks',NaN,1986,1000));
});
