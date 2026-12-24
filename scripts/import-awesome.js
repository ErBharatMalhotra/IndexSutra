import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

const upstream = 'https://github.com/sindresorhus/awesome';
const headers = { 'User-Agent': 'IndexSutra-import', Accept: 'application/vnd.github+json' };
async function get(url) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error('Source request failed: ' + res.status);
  return res;
}
const commit = (await (await get('https://api.github.com/repos/sindresorhus/awesome/commits/main')).json()).sha;
if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid source revision');
const base = 'https://raw.githubusercontent.com/sindresorhus/awesome/' + commit + '/';
const license = await (await get(base + 'license')).text();
if (!license.startsWith('CC0 1.0 Universal')) throw Error('Upstream license requires review');
const markdown = await (await get(base + 'readme.md')).text();
const sectionDomains = {
  Platforms:'development', 'Programming Languages':'development', 'Front-End Development':'development',
  'Back-End Development':'development', 'Computer Science':'science', 'Big Data':'data', Theory:'science',
  Books:'reading', Editors:'productivity', Gaming:'gaming', 'Development Environment':'development',
  Entertainment:'media', Databases:'data', Media:'media', Learn:'education', Security:'security',
  'Content Management Systems':'development', Hardware:'mobile', Business:'business', Work:'productivity',
  Networking:'infrastructure', 'Decentralized Systems':'infrastructure',
  'Health and Social Science':'science', Events:'general', Testing:'development', Miscellaneous:'general'
};
const existing = new Set((await loadCatalog()).filter(e => !e.via?.startsWith(upstream + '/blob/')).map(e => canonicalUrl(e.url)));
const entries = [];
let section = '';
for (const line of markdown.split(/\r?\n/)) {
  const heading = line.match(/^## (.+?)\s*$/);
  if (heading) { section = heading[1]; continue; }
  if (!sectionDomains[section]) continue;
  const match = line.match(/^\s*- \[([^\]]+)\]\((https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:#readme)?)\)/i);
  if (!match) continue;
  const [, name, url] = match;
  const key = canonicalUrl(url);
  if (existing.has(key)) continue;
  existing.add(key);
  const domain = /\b(ai|llm|machine learning|generative ai)\b/i.test(name) ? 'ai' : sectionDomains[section];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'resource';
  const hash = createHash('sha256').update(key).digest('hex').slice(0, 10);
  const anchor = section.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
  const tail = line.slice(match[0].length).trim().replace(/^[-–]\s*/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '').trim();
  const summary = tail && tail.length <= 240 ? tail : 'Community resource list for ' + name + ', indexed under ' + section + '.';
  entries.push({ id: 'list-' + slug + '-' + hash, type: 'list', domain, name,
    summary,
    url: key, source: key, tags: [...new Set([domain, 'curated-list', section.toLowerCase().replace(/[^a-z0-9]+/g, '-')])], pricing: 'unknown', reviewedAt: null,
    via: upstream + '/blob/' + commit + '/readme.md#' + anchor });
}
if (entries.length < 100) throw Error('Unexpectedly small source; inspect upstream format');
const dir = join(root, 'data', 'indexes');
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'awesome.json'), JSON.stringify(entries, null, 2) + '\n');
console.log('Imported ' + entries.length + ' CC0 list references from ' + commit);
