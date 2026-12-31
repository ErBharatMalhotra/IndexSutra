import test from 'node:test';
import assert from 'node:assert/strict';
import {indiaPostPin} from '../src/indiapost.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
import {matchesFilters} from '../public/search-filter.js';
test('historical India Post PIN records retain searchable offices and pinned provenance',()=>{
 const sha='a'.repeat(40),row=indiaPostPin('110001',[
  {officename:'Baroda House S.O',statename:'DELHI',districtname:'Central Delhi'},
  {officename:'Baroda House S.O',statename:'DELHI',districtname:'Central Delhi'}],sha,'2015-04-12');
 assert.equal(row.indiaPostSource.officeCount,1);assert.equal(sourceKind(row),'indiapost');
 assert.ok(row.url.includes(sha));assert.ok(matchesFilters(row,{q:'Baroda House'}));
 assert.deepEqual(validateResource(row),[]);assert.equal(indiaPostPin('../bad',[],sha,'2015-04-12'),null);
});
