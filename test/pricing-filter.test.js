import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesPricing, PRICING_OPTIONS } from '../public/pricing-filter.js';
import { searchCatalog, loadCatalog } from '../src/catalog.js';

test('free tier includes freemium products and excludes free-to-read lists', () => {
  assert.ok(PRICING_OPTIONS.includes('free-available'));
  assert.equal(matchesPricing({pricing:'free'}, 'free-available'), true);
  assert.equal(matchesPricing({pricing:'freemium'}, 'free-available'), true);
  assert.equal(matchesPricing({pricing:'paid'}, 'free-available'), false);
  assert.equal(matchesPricing({pricing:'unknown'}, 'free-available'), false);
  assert.equal(matchesPricing({pricing:'free', pricingEvidence:{scope:'list-access'}}, 'free-available'), false);
  assert.equal(matchesPricing({pricing:'free', pricingEvidence:{scope:'list-access'}}, 'free'), true);
});

test('reviewed free API search includes free tiers and exposes source evidence', async () => {
  const entries = await loadCatalog({select:e=>e.type==='api'});
  const results = searchCatalog(entries, {type:'api', pricing:'free-available'});
  for (const id of ['api-open-meteo-9062de7246','api-frankfurter-9eeab4d982','api-nasa-6db62fa479']) {
    const entry = results.find(e => e.id === id);
    assert.ok(entry, id);
    assert.equal(entry.pricingEvidence?.scope, 'product');
    assert.match(entry.pricingEvidence.url, /^https:\/\//);
  }
});
