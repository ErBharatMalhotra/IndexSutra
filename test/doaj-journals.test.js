import test from 'node:test';
import assert from 'node:assert/strict';
import { openAlexJournal } from '../src/openalex-journal.js';
import { sourceKind } from '../src/provenance.js';
test('journal listings preserve upstream DOAJ flags and distinguish unknown access', () => {
  const input={id:'https://openalex.org/S123',display_name:'Example Journal',type:'journal',
    is_in_doaj:true,is_oa:true,issn_l:'1234-567X',works_count:100,
    topics:[{id:'https://openalex.org/T123',display_name:'Machine learning',count:10,
      field:{display_name:'Computer Science'},subfield:{display_name:'Artificial Intelligence'}}]};
  const row=openAlexJournal(input);
  assert.equal(row.domain,'ai');
  assert.equal(row.openAlexJournalSource.issn,'1234-567X');
  assert.equal(sourceKind(row),'doajjournals');
  assert.equal(openAlexJournal({...input,is_in_doaj:false}),null);
  assert.equal(openAlexJournal({...input,topics:[]}).domain,'general');
  assert.equal(openAlexJournal(input,'development').domain,'development');
});
