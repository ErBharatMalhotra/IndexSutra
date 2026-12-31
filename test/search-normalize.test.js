import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSearch} from '../public/search-normalize.js';
import {createPackFilter,packMayMatch} from '../public/pack-filter.js';
import {matchesFilters} from '../public/search-filter.js';
import {rankResults} from '../public/search-ranking.js';
import {searchCatalog} from '../src/catalog.js';

test('Latin accent and compatibility variants agree across search, ranking and pack pruning',()=>{
 const row={id:'cafe',name:'Café Ａguila',summary:'Guide',type:'book',domain:'reading',tags:['coffee']};
 const filter=createPackFilter([row]);
 for(const q of ['cafe aguila','Cafe\u0301','CAFÉ','Ａguila']){
  assert.ok(packMayMatch(filter,q),q);assert.ok(matchesFilters(row,{q}),q);
  assert.equal(searchCatalog([row],{q})[0],row);
 }
 assert.equal(rankResults([{...row,name:'Other'},row],'cafe aguila')[0],row);
});
test('non-Latin marks remain meaningful',()=>{
 assert.equal(normalizeSearch('हिंदी'),normalizeSearch('हिंदी'.normalize('NFD')));
 assert.notEqual(normalizeSearch('क'),normalizeSearch('क़'));
 assert.notEqual(normalizeSearch('कि'),normalizeSearch('की'));
});
