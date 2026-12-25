import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { rorOrganization } from '../src/ror.js';
import { sourceKind } from '../src/provenance.js';
test('ROR requires active records and preserves registry identity', () => {
  const input={id:'https://ror.org/02d439m40',status:'active',types:['education'],
    names:[{value:'Example University',types:['ror_display']}],
    links:[{type:'website',value:'https://example.org'}],locations:[]};
  const entry=rorOrganization(input);
  assert.equal(entry.id,'ror-education-org-02d439m40');
  assert.equal(entry.url,input.id);
  assert.equal(entry.rorSource.website,'https://example.org/');
  assert.equal(sourceKind(entry),'ror');
  assert.equal(rorOrganization({...input,status:'withdrawn'}),null);
  assert.equal(rorOrganization({...input,links:[{type:'website',value:'http://localhost'}]}).rorSource.website,undefined);
});
test('ROR packs match registry and manifest with unique identities', async () => {
  const read=async p => JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
  const manifest=await read('data/ror-manifest.json'), registry=await read('data/pack-registry.json');
  const ids=new Set(); let total=0;
  for (const pack of registry.filter(p => p.source==='ror')) {
    const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/'+pack.file,import.meta.url))).toString());
    assert.equal(rows.length,manifest.domains[pack.domain]);
    for (const row of rows) {
      assert.ok(row.id.startsWith(pack.prefix) && row.domain===pack.domain && row.pack===pack.id);
      assert.ok(!ids.has(row.url)); ids.add(row.url); total++;
    }
  }
  assert.equal(total,manifest.indexed);
});
