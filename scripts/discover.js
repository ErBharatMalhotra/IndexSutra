import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

// Discovery produces suggestions only. Nothing is added to the public catalog.
const topics = [
  ['mcp-server', 'mcp'], ['agent-skills', 'skill'], ['ai-agents', 'agent'],
  ['llm', 'tool'], ['llm-framework', 'framework'], ['llm-dataset', 'dataset'],
  ['generative-ai', 'project'], ['public-apis', 'api'], ['llm-api', 'api'],
  ['llm-model', 'model'], ['ai-prompts', 'prompt'], ['ai-workflow', 'workflow']
];
const rotating = [
  [['privacy','software','security'], ['cybersecurity','project','security'], ['awesome-list','list','general']],
  [['education','course','education'], ['game-development','project','gaming'], ['design-tools','software','design']],
  [['self-hosted','software','infrastructure'], ['databases','project','data'], ['productivity','software','productivity']],
  [['open-science','project','science'], ['mobile-apps','software','mobile'], ['media-tools','software','media']],
  [['business-tools','software','business'], ['web-development','project','development'], ['awesome-lists','list','general']],
  [['open-data','dataset','data'], ['ebooks','book','reading'], ['open-source','project','general']],
  [['linux','software','development'], ['learning-resources','list','education'], ['digital-privacy','list','security']]
];
const day = Math.floor(Date.now() / 86400000);
const searches = [...topics.map(([topic, type]) => [topic, type, topic === 'public-apis' ? 'development' : 'ai']), ...rotating[day % rotating.length]];
const existing = new Set((await loadCatalog()).map(e => canonicalUrl(e.url)));
const candidates = new Map(), errors = [];
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'IndexSutra-discovery', 'X-GitHub-Api-Version': '2022-11-28' };
if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
for (const [topic, type, domain] of searches) {
  const url = new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q', 'topic:' + topic + ' archived:false fork:false');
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
