import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog } from '../src/catalog.js';

// Check public access to the list itself, without credentials or redirects.
const file = join(root, 'data', 'list-access.json');
let evidence = {};
try { evidence = JSON.parse(await readFile(file, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const limit = Number(process.env.LIST_CHECK_LIMIT || 60);
const lists = await loadCatalog({select:e=>e.type==='list'});
const eligible = lists.filter(e => {
  const u = new URL(e.url);
  return e.type === 'list' && u.protocol === 'https:' && !u.username && !u.password && !u.port &&
    ['github.com', 'fmhy.net'].includes(u.hostname) && (!e.pricing || ['unknown','free'].includes(e.pricing));
});
const groups = new Map();
for (const e of eligible) {
  const group = e.domain || 'ai';
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push(e);
}
for (const group of groups.values()) group.sort((a,b) =>
  (evidence[a.id]?.checkedAt || '').localeCompare(evidence[b.id]?.checkedAt || '') || a.id.localeCompare(b.id));
const queue = [];
while ([...groups.values()].some(g => g.length)) {
  for (const group of groups.values()) if (group.length) queue.push(group.shift());
}
let passed = 0, failed = 0;
for (const entry of queue.slice(0, Math.max(0, limit))) {
  try {
    const response = await fetch(entry.url, { method: 'HEAD', redirect: 'manual',
      signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'IndexSutra-list-access-check' } });
    if (response.status !== 200) throw Error('HTTP ' + response.status);
    evidence[entry.id] = { url: entry.url, status: 200, checkedAt: new Date().toISOString().slice(0,10) };
    passed++;
  } catch { delete evidence[entry.id]; failed++; }
  await new Promise(resolve => setTimeout(resolve, 800));
}
await mkdir(join(root, '.cache'), { recursive: true });
await writeFile(join(root, '.cache', 'list-access-report.json'), JSON.stringify({ passed, failed, evidence }, null, 2) + '\n');
if (process.argv.includes('--save')) await writeFile(file, JSON.stringify(evidence, null, 2) + '\n');
console.log('List access checks: ' + passed + ' passed, ' + failed + ' failed.' + (process.argv.includes('--save') ? ' Evidence saved.' : ' See .cache/list-access-report.json.'));
