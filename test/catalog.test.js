import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { loadCatalog, validateResource, searchCatalog, badgeSvg, root } from '../src/catalog.js';

const sample = {
  id: 'example', type: 'tool', name: 'Example', summary: 'A local coding tool.',
  url: 'https://example.org', source: 'https://example.org/docs', tags: ['local', 'coding']
};

test('validates required fields and URL schemes', () => {
  assert.deepEqual(validateResource(sample), []);
  assert.ok(validateResource({ ...sample, url: 'javascript:alert(1)' }).includes('Invalid HTTPS url'));
  assert.ok(validateResource({ ...sample, id: '../escape' }).includes('Invalid id'));
  assert.ok(validateResource({ ...sample, type: 'unknown' }).includes('Invalid type'));
  assert.ok(validateResource({ ...sample, tags: [] }).includes('Invalid tags'));
});
test('search applies words and filters', () => {
  const entries = [sample, { ...sample, id: 'other', type: 'agent', tags: ['remote'] }];
  assert.equal(searchCatalog(entries, { q: 'local coding', type: 'tool' }).length, 1);
  assert.equal(searchCatalog(entries, { tag: 'remote' }).length, 1);
  assert.equal(searchCatalog(entries, { q: 'absent' }).length, 0);
});
test('catalog is valid and IDs are unique', async () => {
  const entries = await loadCatalog({select:e=>!e.pack});
  assert.ok(entries.length > 0);
  assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
  assert.ok(entries.every(e => validateResource(e).length === 0));
});
test('badge labels are escaped', () => {
  const svg = badgeSvg('<script>alert(1)</script>');
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('&lt;script&gt;'));
});
test('MCP responds to initialization and search over stdio', () => {
  const messages = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'search_resources', arguments: { q: 'coding', limit: 2 } } }
  ];
  const child = spawnSync(process.execPath, ['scripts/mcp.js'], {
    cwd: root, input: messages.map(m => JSON.stringify(m)).join('\n') + '\n', encoding: 'utf8'
  });
  assert.equal(child.status, 0, child.stderr);
  const responses = child.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(responses.length, 3);
  assert.equal(responses[0].result.protocolVersion, '2025-06-18');
  assert.equal(responses[1].result.tools.length, 4);
  assert.ok(JSON.parse(responses[2].result.content[0].text).length <= 2);
});

test('topic filters include imported resources and preserve upstream metadata', async () => {
  const entries = await loadCatalog({select:e=>e.domain==='security' && e.type==='api'});
  const security = searchCatalog(entries, { domain: 'security', type: 'api' });
  assert.ok(security.length > 0);
  assert.ok(security.every(e => e.domain === 'security' && e.type === 'api'));
  assert.ok(security.some(e => e.via?.startsWith('https://github.com/public-apis/public-apis/blob/') && e.access));
  assert.ok(validateResource({ ...sample, domain: 'invalid' }).includes('Invalid domain'));
});

test('free list filter uses recorded public-access evidence', async () => {
  const entries = await loadCatalog({select:e=>e.type==='list'});
  const free = searchCatalog(entries, { type: 'list', pricing: 'free' });
  assert.ok(free.length > 0);
  assert.ok(free.some(e => e.pricingEvidence?.scope === 'list-access'));
  assert.ok(free.every(e => e.type === 'list' && e.pricing === 'free'));
});
