import test from 'node:test';
import assert from 'node:assert/strict';
import { coverage } from '../src/coverage.js';

test('coverage breaks down resource types and provenance per domain', () => {
  const report = coverage([
    {type:'book',domain:'reading',gutenbergSource:{}},
    {type:'book',domain:'reading',gutenbergSource:{}},
    {type:'api',domain:'development'},
    {type:'dataset',domain:'development',dataciteSource:{}}
  ]);
  assert.deepEqual(report.total.byType,{book:2,api:1,dataset:1});
  assert.deepEqual(report.total.bySource,{gutenberg:2,community:1,datacite:1});
  assert.deepEqual(report.domains.reading.bySource,{gutenberg:2});
  assert.deepEqual(report.domains.development.byType,{api:1,dataset:1});
  assert.deepEqual(report.domains.health.byType,{});
});
