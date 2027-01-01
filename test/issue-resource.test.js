import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIssueResource } from '../src/issue-resource.js';

test('accepts GitHub form and website submission bodies', () => {
  const resource = { id: 'example', summary: 'Text with {braces}' };
  const json = JSON.stringify(resource);
  assert.deepEqual(parseIssueResource('### Resource JSON\n\n```json\n' + json + '\n```\n\n### Checks\n- [x] Checked'), resource);
  assert.deepEqual(parseIssueResource('Please review this resource:\n\n' + json), resource);
});

test('rejects missing and malformed resources', () => {
  assert.throws(() => parseIssueResource('No resource'));
  assert.throws(() => parseIssueResource('```json\n{broken}\n```'));
});
