import test from 'node:test';
import assert from 'node:assert/strict';
import { qualityReport, qualityPage } from '../src/quality-report.js';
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
