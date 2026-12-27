import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { root, validateResource } from '../src/catalog.js';
import { worldBankDomain, worldBankCatalogRecord } from '../src/worldbank-catalog.js';
import { sourceKind } from '../src/provenance.js';
import { resourceIdentifiers } from '../public/resource-identifiers.js';

test('World Bank records retain source-specific evidence and identifiers', () => {
  const item={id:'EDU.1',name:'School attendance',source:{id:'12',value:'Education Statistics'},topics:[]};
  assert.equal(worldBankDomain(item),'education');
  const row=worldBankCatalogRecord(item,worldBankDomain(item));
  assert.deepEqual(validateResource(row),[]);
  assert.equal(sourceKind(row),'worldbankcatalog');
  assert.deepEqual(resourceIdentifiers(row),['EDU.1']);
  assert.match(row.source,/source=12/);
  assert.equal(worldBankCatalogRecord({...item,id:'../bad'},'education'),null);
});

test('published World Bank catalog has unique codes and excludes existing WDI codes', () => {
  const read=path=>JSON.parse(readFileSync(join(root,path)));
  const registry=read('data/pack-registry.json').filter(p=>p.source==='worldbankcatalog');
  const manifest=read('data/worldbank-catalog-manifest.json');
  const codes=new Set(read('data/indexes/worldbank.json').map(r=>r.worldBankSource.code.toUpperCase()));
  let count=0;
  for (const p of registry) {
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))));
    for (const row of rows) {
      const code=row.worldBankCatalogSource.code.toUpperCase();
      assert.ok(!codes.has(code),code);
      codes.add(code);
      assert.equal(row.domain,p.domain);
      assert.equal(sourceKind(row),'worldbankcatalog');
      count++;
    }
  }
  assert.equal(count,manifest.indexed);
  assert.ok(registry.length>=8 && count>=5000);
});
