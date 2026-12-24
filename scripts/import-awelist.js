import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

const upstream = 'https://github.com/awelist/awesome';
async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'IndexSutra-import' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error('Source request failed: ' + res.status);
  return res;
}
const commit = (await (await get('https://api.github.com/repos/awelist/awesome/commits/main')).json()).sha;
if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid source revision');
const base = 'https://raw.githubusercontent.com/awelist/awesome/' + commit + '/';
if (!(await (await get(base + 'LICENSE')).text()).includes('CC0 1.0 Universal')) throw Error('Upstream license requires review');
const markdown = await (await get(base + 'README.md')).text();
const sections = {
  'AI, Emerging & Frontier Tech':'ai', 'Applied Sciences & Mathematics':'science',
  'Applied Tech & Industry Verticals':'science', 'Business, Marketing & Creator Economy':'business',
  'Cloud, Data & Operations':'infrastructure', 'Cybersecurity, Privacy & Decentralized Networks':'security',
  'Lifestyle, Productivity & Travel':'lifestyle', 'Media, Design & Experience':'design',
  'Society, Policy & Sustainability':'general', 'Software Engineering & Web Technologies':'development'
};
const existing = new Set((await loadCatalog()).filter(e => !e.via?.startsWith(upstream + '/blob/')).map(e => canonicalUrl(e.url)));
const entries = [];
let section = '';
for (const line of markdown.split(/\r?\n/)) {
  const heading = line.match(/^## (.+?)\s*$/);
  if (heading) { section = heading[1]; continue; }
  if (!sections[section]) continue;
  const match = line.match(/^\s*- \*\*\[([^\]]+)\]\((https:\/\/github\.com\/[\w.-]+\/[\w.-]+)\):?\*\*:?\s*(.*)$/i);
  if (!match) continue;
  const [, name, url, description] = match;
  const key = canonicalUrl(url);
  if (existing.has(key)) continue;
  existing.add(key);
  const domain = sections[section];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'resource';
  const hash = createHash('sha256').update(key).digest('hex').slice(0, 10);
  const summary = description.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '').trim();
  entries.push({ id: 'list-' + slug + '-' + hash, type: 'list', domain, name,
    summary: summary && summary.length <= 240 ? summary : 'Community resource list for ' + name + '.',
    url: key, source: key, tags: [domain, 'curated-list'], pricing: 'unknown', reviewedAt: null,
    via: upstream + '/blob/' + commit + '/README.md' });
}
if (entries.length < 100) throw Error('Unexpectedly small source; inspect upstream format');
await writeFile(join(root, 'data', 'indexes', 'awelist.json'), JSON.stringify(entries, null, 2) + '\n');
console.log('Imported ' + entries.length + ' CC0 references from ' + commit);
