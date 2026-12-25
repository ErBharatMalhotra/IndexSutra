import test from 'node:test';
import assert from 'node:assert/strict';
import { rankResults } from '../public/search-ranking.js';
import { searchCatalog } from '../src/catalog.js';
test('title relevance ranks exact and prefix matches ahead of incidental mentions', () => {
  const rows = [
    {name:'Energy report',summary:'Climate change research',type:'paper',tags:[]},
    {name:'Climate change guide',summary:'Guide',type:'book',tags:[]},
    {name:'Climate change',summary:'Overview',type:'book',tags:[]}
  ];
  assert.deepEqual(rankResults(rows,'Climate change').map(e => e.name),
    ['Climate change','Climate change guide','Energy report']);
  assert.equal(searchCatalog(rows,{q:'Climate change'})[0].name,'Climate change');
  assert.equal(rankResults(rows,''),rows);
});
