import test from 'node:test';
import assert from 'node:assert/strict';
import {agrovocConcept} from '../src/agrovoc.js';
import {sourceKind} from '../src/provenance.js';
import {searchableText} from '../public/pack-filter.js';
import {matchesFilters} from '../public/search-filter.js';

test('AGROVOC retains attributed multilingual labels for search',()=>{
  const row=agrovocConcept('4788',{en:'methods',fr:'méthodes',es:'métodos'});
  assert.equal(sourceKind(row),'agrovoc');
  assert.equal(row.agrovocSource.license,'CC-BY-IGO-3.0');
  assert.equal(row.agrovocSource.labels.fr,'méthodes');
  assert.ok(searchableText(row).includes('methodes'));
  assert.ok(matchesFilters(row,{q:'méthodes'}));
  assert.ok(matchesFilters(row,{q:'metodos'}));
  assert.equal(agrovocConcept('bad',{en:'test'}),null);
  assert.equal(agrovocConcept('42',{fr:'test'}),null);
});
