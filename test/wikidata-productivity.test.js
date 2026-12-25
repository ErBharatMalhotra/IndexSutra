import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
test('productivity and community discovery retains traceable virtual records', async () => {
  const read=async path => JSON.parse(await readFile(new URL('../' + path,import.meta.url),'utf8'));
  const classes=await read('data/wikidata-classes.json');
  const records=await read('data/indexes/wikidata.json');
  const snapshots=await read('data/wikidata-snapshots.json');
  for (const domain of ['productivity','travel','lifestyle','general']) {
    const selected=classes.filter(c => c.domain === domain && c.virtual);
    assert.ok(selected.length);
    assert.ok(selected.every(c => Array.isArray(snapshots[c.id]?.rows)));
    const ids=new Set(selected.map(c => c.id));
    const members=records.filter(r => ids.has(r.wikidataSource.class));
    assert.ok(members.length);
    assert.ok(members.every(r => r.virtual && r.domain === domain &&
      r.source === 'https://www.wikidata.org/wiki/' + r.wikidataSource.item));
  }
});
