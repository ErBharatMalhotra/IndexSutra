import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSourceCounts} from '../src/source-counts.js';
test('missing source packs fail the release check',()=>{
 const packs=[{source:'example',count:5},{source:'example',count:2}];
 assert.doesNotThrow(()=>assertSourceCounts(packs,{example:{indexed:7}}));
 assert.throws(()=>assertSourceCounts(packs,{example:{indexed:8}}),/Source count mismatch/);
});
