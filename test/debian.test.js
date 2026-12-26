import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDebianStanza, debianPackage } from '../src/debian.js';
import { sourceKind } from '../src/provenance.js';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
test('Debian package metadata preserves version and architecture', () => {
  const fields=parseDebianStanza('Package: example-lib\nVersion: 1:2.3-1\nArchitecture: all\nSection: python\nDescription: Python library\n extended description');
  const row=debianPackage(fields);
  assert.equal(row.domain,'development');
  assert.equal(row.debianSource.version,'1:2.3-1');
  assert.equal(row.debianSource.architecture,'all');
  assert.equal(sourceKind(row),'debian');
  assert.equal(debianPackage({...fields,Section:'debug'}),null);
  assert.equal(debianPackage({...fields,Architecture:'arm64'}),null);
});
test('Debian package IDs distinguish punctuation', () => {
  const fields={Package:'example-c',Version:'1',Architecture:'amd64',Section:'devel',Description:'Example library'};
  assert.notEqual(debianPackage(fields).id,debianPackage({...fields,Package:'example+c'}).id);
});
test('Debian packs match the release manifest', async () => {
  const manifest=JSON.parse(await readFile(new URL('../data/debian-manifest.json',import.meta.url),'utf8'));
  let total=0;
  for (const [domain,count] of Object.entries(manifest.domains)) {
    const bytes=await readFile(new URL('../data/indexes/debian-'+domain+'.json.gz',import.meta.url));
    const rows=JSON.parse(gunzipSync(bytes));
    assert.equal(rows.length,count);
    assert.ok(rows.every(r => r.domain===domain && r.debianSource.suite===manifest.suite));
    total+=count;
  }
  assert.equal(total,manifest.indexed);
});
