import test from 'node:test';
import assert from 'node:assert/strict';
import {qualityReport} from '../src/quality-report.js';
test('explicit source terms count once per listing without implying link checks',()=>{
  const r=qualityReport([
    {domain:'sports',f1dbSource:{license:'CC-BY-4.0'}},
    {domain:'arts',ngaSource:{metadataLicense:'CC0-1.0'}},
    {domain:'arts'}
  ]);
  assert.equal(r.total.sourceDeclaredTerms,2);
  assert.equal(r.domains.arts.sourceDeclaredTerms,1);
  assert.equal(r.total.freshReachable,0);
});
