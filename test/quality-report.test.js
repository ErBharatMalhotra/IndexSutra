import test from 'node:test';
import assert from 'node:assert/strict';
import { qualityReport, qualityPage, summarizeQuality } from '../src/quality-report.js';
test('quality report keeps evidence scopes and stale results separate', () => {
  const report=qualityReport([
    {domain:'ai',linkHealth:{status:200,checkedAt:'2026-11-01'},repositoryHealth:{status:'public'},
      pricingEvidence:{scope:'list-access'}},
    {domain:'ai',linkHealth:{status:404,checkedAt:'2026-09-01'},pricingEvidence:{scope:'product'}},
    {domain:'health',linkHealth:{status:403,checkedAt:'2026-11-01'}},
    {domain:'health'}
  ],'2026-11-24');
  assert.equal(report.total.listings,4);
  assert.equal(report.total.reachable,1);
  assert.equal(report.total.missing,1);
  assert.equal(report.total.restricted,1);
  assert.equal(report.total.staleLinkChecks,1);
  assert.equal(report.total.productPriceReviews,1);
  assert.equal(report.domains.ai.publicRepositories,1);
  assert.equal(report.domains.health.linkChecked,1);
  assert.match(qualityPage(report),/Catalog quality/);
});

test('fresh evidence and source concentration remain scoped to each domain', () => {
  const report=summarizeQuality(qualityReport([
    {domain:'ai',uniprotSource:{},linkHealth:{status:200,checkedAt:'2026-11-20T12:00:00Z'}},
    {domain:'ai',uniprotSource:{},linkHealth:{status:200,checkedAt:'2026-12-20'}},
    {domain:'ai',meshSource:{},linkHealth:{status:403,checkedAt:'2026-11-22'}},
    {domain:'health',meshSource:{},linkHealth:{status:200,checkedAt:'2026-09-01'}}
  ],'2026-11-24'));
  assert.equal(report.domains.ai.freshLinkChecks,2);
  assert.equal(report.domains.ai.freshReachable,1);
  assert.equal(report.domains.ai.staleLinkChecks,1);
  assert.equal(report.domains.ai.sourceDiversity.sources,2);
  assert.equal(report.domains.ai.sourceDiversity.largestSource,'uniprot');
  assert.equal(report.domains.ai.sourceDiversity.largestSourceShare,2/3);
  assert.equal(report.domains.health.freshReachable,0);
  assert.equal(report.domains.security.sourceDiversity.largestSourceShare,0);
  assert.match(qualityPage(report),/Largest source share/);
});

test('declared terms and fresh reachability are independent evidence',()=>{
 const r=summarizeQuality(qualityReport([
  {domain:'ai',huggingFaceSource:{license:'apache-2.0'}},
  {domain:'ai',linkHealth:{status:200,checkedAt:'2026-11-23'}},
  {domain:'ai'}
 ],'2026-11-24'));
 assert.equal(r.domains.ai.sourceDeclaredTerms,1);
 assert.equal(r.domains.ai.evidenceCoverage.declaredTerms,1/3);
 assert.equal(r.domains.ai.evidenceCoverage.freshReachable,1/3);
});
