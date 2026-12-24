import { createHash } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';

const upstream = 'https://github.com/public-apis/public-apis';
async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'IndexSutra-import' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error('Source request failed: ' + res.status);
  return res;
}
const commit = (await (await get('https://api.github.com/repos/public-apis/public-apis/commits/master')).json()).sha;
if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid source revision');
const base = 'https://raw.githubusercontent.com/public-apis/public-apis/' + commit + '/';
const license = await (await get(base + 'LICENSE')).text();
if (!license.startsWith('MIT License') || !license.includes('Copyright')) throw Error('Upstream license requires review');
const markdown = await (await get(base + 'README.md')).text();
const groups = {
  ai:['Machine Learning'], security:['Anti-Malware','Authentication & Authorization','Security','Privacy'],
  development:['Development','Programming','Continuous Integration','Open Source Projects','APIs'],
  media:['Anime','Entertainment','Music','Photography','Art & Design'],
  reading:['Books','Dictionaries'], business:['Business','Finance','Jobs','Shopping','Currency Exchange'],
  productivity:['Calendar','Documents & Productivity','Email','Events'], science:['Animals','Environment','Health','Science & Math'],
  data:['Data Validation','Open Data','Government','Geocoding','Patent'], gaming:['Games & Comics'],
  lifestyle:['Food & Drink','Travel','Weather'], infrastructure:['Cloud Storage & File Sharing','Blockchain','Cryptocurrency']
};
const domainMap = Object.fromEntries(Object.entries(groups).flatMap(([domain, names]) => names.map(name => [name, domain])));
const existing = new Set((await loadCatalog()).filter(e => !e.via?.startsWith(upstream + '/blob/')).map(e => canonicalUrl(e.url)));
const entries = [];
let section = '', index = false;
for (const line of markdown.split(/\r?\n/)) {
  if (line === '## Index') { index = true; continue; }
  if (index && /^## /.test(line)) break;
  if (!index) continue;
  const heading = line.match(/^### (.+?)\s*$/);
  if (heading) { section = heading[1]; continue; }
  if (!section) continue;
  const match = line.match(/^\|\s*\[([^\]]+)\]\((https:\/\/[^\s)]+)\)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*Yes\s*\|\s*([^|]+)\|/i);
  if (!match) continue;
  const [, name, rawUrl, description, auth, cors] = match;
  let url;
  try { url = new URL(rawUrl); } catch { continue; }
  if (url.username || url.password) continue;
  for (const key of [...url.searchParams.keys()]) if (key.startsWith('utm_')) url.searchParams.delete(key);
  const key = canonicalUrl(url.href);
  if (existing.has(key)) continue;
  existing.add(key);
  const domain = domainMap[section] || 'general';
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'resource';
  const hash = createHash('sha256').update(key).digest('hex').slice(0, 10);
  const summary = description.trim().replace(/[*`]/g, '');
  entries.push({ id: 'api-' + slug + '-' + hash, type: 'api', domain, name,
    summary: summary.length <= 300 ? summary : name + ' API in the ' + section + ' category.',
    url: key, source: key, tags: [...new Set([domain, 'api', section.toLowerCase().replace(/[^a-z0-9]+/g, '-')])],
    pricing: 'unknown', reviewedAt: null, via: upstream + '/blob/' + commit + '/README.md',
    access: { auth: auth.trim().replace(/`/g, ''), cors: cors.trim() } });
}
if (entries.length < 100) throw Error('Unexpectedly small source; inspect upstream format');
await mkdir(join(root, 'data', 'indexes'), { recursive: true });
await mkdir(join(root, 'third-party'), { recursive: true });
await writeFile(join(root, 'third-party', 'public-apis-LICENSE.txt'), license);
await writeFile(join(root, 'data', 'indexes', 'public-apis.json'), JSON.stringify(entries, null, 2) + '\n');
console.log('Imported ' + entries.length + ' MIT API references from ' + commit);
