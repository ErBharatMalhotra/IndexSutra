import test from 'node:test';
import assert from 'node:assert/strict';
import { balancedAuditQueue } from '../src/audit-queue.js';
test('audit rotates domains and hosts and prioritizes never checked links', () => {
  const item=(domain,host,id,lastChecked=0) => ({entry:{domain,id},url:{hostname:host},lastChecked});
  const items=[item('ai','a','a1',100),item('ai','a','a2'),item('ai','b','b1'),
    item('health','c','c1'),item('health','c','c2')];
  const first=balancedAuditQueue(items,3);
  assert.equal(new Set(first.map(x => x.entry.domain)).size,2);
  assert.ok(!first.some(x => x.entry.id==='a1'));
  assert.equal(balancedAuditQueue(items,99).length,5);
});
