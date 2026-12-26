import test from 'node:test';
import assert from 'node:assert/strict';
import { openAlexTopic } from '../src/openalex.js';
import { sourceKind } from '../src/provenance.js';
test('OpenAlex topics preserve taxonomy and reject invalid IDs', () => {
  const input={id:'https://openalex.org/T123',display_name:'Machine learning',
    field:{display_name:'Computer Science'},subfield:{display_name:'Artificial Intelligence'},
    works_count:42,updated_date:'2026-12-01T00:00:00'};
  const row=openAlexTopic(input);
  assert.equal(row.domain,'ai');
  assert.equal(row.openAlexSource.worksCount,42);
  assert.equal(row.source,input.id);
  assert.equal(openAlexTopic(input,'development').id,'openalex-development-t123');
  assert.equal(sourceKind(row),'openalex');
  assert.equal(openAlexTopic({...input,id:'https://example.org/T123'}),null);
  assert.equal(openAlexTopic({...input,works_count:-1}),null);
});
