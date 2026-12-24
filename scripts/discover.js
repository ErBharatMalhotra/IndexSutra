import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

// Discovery produces suggestions only. Nothing is added to the public catalog.
// Every domain is searched on every run. Candidates remain subject to review.
const searches = [
  ['mcp-server','mcp','ai'], ['agent-skills','skill','ai'], ['ai-agents','agent','ai'],
  ['llm','tool','ai'], ['machine-learning','model','ai'],
  ['developer-tools','software','development'], ['public-apis','api','development'],
  ['privacy','software','security'], ['cybersecurity','project','security'],
  ['education','course','education'], ['design-tools','tool','design'],
  ['game-development','project','gaming'], ['books','reference','reading'],
  ['productivity','software','productivity'], ['databases','software','data'],
  ['open-data','dataset','data'], ['science','project','science'],
  ['business-tools','software','business'], ['self-hosted','software','infrastructure'],
  ['mobile-apps','software','mobile'], ['media-tools','software','media'],
  ['healthcare','reference','health'], ['finance','software','finance'], ['legal','reference','law'],
  ['climate','dataset','environment'], ['travel','reference','travel'], ['recipes','project','food'],
  ['sports','dataset','sports'], ['digital-humanities','reference','arts'], ['digital-history','reference','history'],
  ['agriculture','dataset','agriculture'], ['open-government','dataset','government'],
  ['language-learning','project','languages'], ['engineering','project','engineering'],
  ['renewable-energy','dataset','energy'], ['transportation','dataset','transport'],
  ['open-source','project','general'],
  ['awesome-lists','list','general']
];
const existing = new Set((await loadCatalog({includeUnavailable:true})).map(e => canonicalUrl(e.url)));
const candidates = new Map(), errors = [];
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'IndexSutra-discovery', 'X-GitHub-Api-Version': '2022-11-28' };
if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
for (const [topic, type, domain] of searches) {
  const url = new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q', 'topic:' + topic + ' archived:false fork:false stars:>=3');
  url.searchParams.set('sort', 'updated');
  url.searchParams.set('per_page', '20');
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const body = await response.json();
    for (const repo of body.items || []) {
      if (!repo.html_url?.startsWith('https://github.com/')) continue;
      const key = canonicalUrl(repo.html_url);
      if (existing.has(key) || candidates.has(key)) continue;
      candidates.set(key, {
        name: repo.name, url: repo.html_url, summary: repo.description || '',
        suggestedType: type, suggestedDomain: domain, source: 'github-topic:' + topic,
        stars: repo.stargazers_count, updatedAt: repo.pushed_at,
        status: 'pending-review'
      });
    }
  } catch (error) {
    errors.push({ topic, error: error.message });
    console.error('Discovery failed for ' + topic + ': ' + error.message);
  }
  await new Promise(resolve => setTimeout(resolve, process.env.GITHUB_TOKEN ? 2100 : 6200));
}
const dir = join(root, '.cache');
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'candidates.json'), JSON.stringify({
  discoveredAt: new Date().toISOString(), errors, candidates: [...candidates.values()]
}, null, 2) + '\n');
console.log('Saved ' + candidates.size + ' suggestions to .cache/candidates.json');
if (errors.length === searches.length) process.exitCode = 1;
