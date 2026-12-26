import test from 'node:test';
import assert from 'node:assert/strict';
import { createUkRedirects } from '../src/uk-redirects.js';
test('preserves old UK IDs when a dataset changes domain repeatedly', () => {
  const uuid='12345678-1234-1234-1234-123456789abc';
  const row=domain => ({id:'ukdata-'+domain+'-dataset-'+uuid,ukDataSource:{id:uuid}});
  const [a,b,c]=['general','health','biology'].map(row);
  assert.deepEqual(createUkRedirects([b],[c],{[a.id]:b.id}),{[b.id]:c.id,[a.id]:c.id});
  assert.deepEqual(createUkRedirects([b],[],{[a.id]:b.id}),{});
  assert.deepEqual(createUkRedirects([b],[b]),{});
});
