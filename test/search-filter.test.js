import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesFilters } from '../public/search-filter.js';
import { packSearchRow } from '../public/pack-search.js';
test('search filters combine source, topic, evidence and exact identifiers', () => {
  const row=packSearchRow({id:'uniprot-p04637',name:'Cellular antigen',summary:'Human protein',
    type:'reference',domain:'biology',tags:['protein'],uniprotSource:{accession:'P04637'}},
    {orderBase:0,source:'uniprot'},0);
  assert.ok(matchesFilters(row,{domain:'biology',source:'uniprot',q:'P04637',tag:'protein'}));
  assert.equal(matchesFilters(row,{quality:'reachable-link'}),false);
  assert.equal(matchesFilters(row,{pricing:'free-available'}),false);
});
