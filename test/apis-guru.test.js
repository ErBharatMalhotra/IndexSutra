import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { apisGuruRecord } from '../src/apis-guru.js';
import { sourceKind } from '../src/provenance.js';
test('API directory records link preferred specs without claiming free access', () => {
  const item={preferred:'1',versions:{'1':{swaggerUrl:'https://api.apis.guru/v2/specs/example/1/openapi.json',
    openapiVer:'3.0.0',info:{title:'Example', 'x-apisguru-categories':['financial']},
    externalDocs:{url:'https://example.org/docs'}}}};
  const row=apisGuruRecord('example',item);
  assert.equal(row.domain,'finance');
  assert.equal(row.pricing,'unknown');
  assert.equal(row.apisGuruSource.docs,'https://example.org/docs');
  assert.equal(sourceKind(row),'apisguru');
  assert.equal(apisGuruRecord('bad',{preferred:'1',versions:{'1':{info:{title:'Bad'},swaggerUrl:'http://example.org'}}}),null);
});
test('API directory packs match manifest', async () => {
  const manifest=JSON.parse(await readFile(new URL('../data/apisguru-manifest.json',import.meta.url),'utf8'));
  let total=0;
  for (const [domain,count] of Object.entries(manifest.domains)) {
    const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/apisguru-'+domain+'.json.gz',import.meta.url))));
    assert.equal(rows.length,count);
    assert.ok(rows.every(r => r.domain===domain && r.url.startsWith('https://api.apis.guru/v2/specs/')));
    total+=count;
  }
  assert.equal(total,manifest.indexed);
});
