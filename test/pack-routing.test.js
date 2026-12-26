import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { packForResource } from '../public/pack-routing.js';
test('every pack routes representative resource details to its own shard', () => {
  const packs=JSON.parse(readFileSync(join(root,'data/pack-registry.json'),'utf8'));
  for (const pack of packs) {
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',pack.file))).toString());
    for (const row of [rows[0],rows[Math.floor(rows.length/2)],rows.at(-1)]) {
      assert.equal(packForResource(row.id,packs)?.id,pack.id,row.id);
    }
  }
  assert.equal(packForResource('unknown-resource',packs),undefined);
});
