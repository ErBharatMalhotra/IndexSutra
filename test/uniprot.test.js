import test from 'node:test';
import assert from 'node:assert/strict';
import { proteinRecord } from '../src/uniprot.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
test('reviewed protein records preserve accession, organism and release', () => {
  const row=proteinRecord(['P04637','Cellular tumor antigen p53','TP53','Homo sapiens','9606','Evidence at protein level','5.0'],'2026_04');
  assert.deepEqual(validateResource(row),[]);
  assert.equal(sourceKind(row),'uniprot');
  assert.equal(row.uniprotSource.taxId,'9606');
  assert.equal(row.uniprotSource.annotationScore,5);
  assert.ok(row.aliases.includes('TP53'));
  assert.ok(/^uniprot-\d+$/.test(row.pack));
  assert.equal(proteinRecord(['bad','name','','human','9606'],'2026_04'),null);
});
