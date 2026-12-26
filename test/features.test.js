import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWiki } from '../src/fmhy.js';
import { candidateId, candidateResource } from '../src/review.js';
import { loadCatalog, searchCatalog } from '../src/catalog.js';

test('FMHY explorer extracts linked resources without copying notes', () => {
  const groups = parseWiki('# ► Privacy\n* ⭐ **[Example](https://example.org/)** - description\n## Tools\n* [Other](https://other.org/)\n* [Example](https://example.org/)', 'Adblock');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].domain, 'security');
  assert.equal(groups[0].resources[0].name, 'Example');
  assert.equal(groups[1].resources.length, 1);
  assert.ok(groups.every(g => g.source.startsWith('https://github.com/fmhy/FMHY/wiki/')));
  assert.deepEqual(parseWiki('anything','unknown'), []);
});

test('discovery drafts have stable IDs and reject external URLs', () => {
  const c = { name:'Example', url:'https://github.com/Owner/Repo', summary:'A project.',
    suggestedType:'project', suggestedDomain:'development' };
  const draft = candidateResource(c);
  assert.equal(draft.id, candidateId('https://github.com/owner/repo'));
  assert.equal(draft.reviewedAt, null);
  assert.equal(draft.pricing, 'unknown');
  assert.throws(() => candidateResource({...c,url:'https://example.org/owner/repo'}));
});

test('pricing evidence distinguishes product, list access and software licenses', async () => {
  const entries = await loadCatalog({select:e=>!e.pack});
  assert.ok(searchCatalog(entries,{pricing:'freemium'}).some(e => e.pricingEvidence?.scope === 'product'));
  assert.ok(entries.some(e => e.repositoryLicense?.license));
  assert.ok(entries.every(e => e.pricingEvidence?.scope !== 'repository-license'));
  assert.ok(entries.some(e => e.pricingEvidence?.scope === 'list-access'));
  assert.equal(entries.find(e => e.id === 'gemini-api').pricing, 'freemium');
});
