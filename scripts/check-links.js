import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { root, loadCatalog } from '../src/catalog.js';

const hosts = new Set(JSON.parse(await readFile(join(root, 'data/check-hosts.json'), 'utf8')));
const baselinePath = process.env.INDEXSUTRA_LINK_BASELINE || join(root, 'data/link-baseline.json');
let baseline = {};
try { baseline = JSON.parse(await readFile(baselinePath, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const entries = await loadCatalog();
const results = [];
const daily = process.argv.includes('--daily');
const shard = Math.floor(Date.now() / 86400000) % 7;
const inShard = id => createHash('sha256').update(id).digest().readUInt32BE(0) % 7 === shard;
const nextBaseline = { ...baseline };
// Only explicitly approved hosts are contacted. Redirects are reported, never followed.
for (const entry of entries) {
  if (daily && !inShard(entry.id)) continue;
  const url = new URL(entry.source);
  let result = { id: entry.id, url: url.href, status: 'skipped-host' };
  if (url.protocol === 'https:' && !url.username && !url.password && !url.port && hosts.has(url.hostname)) {
    try {
      const response = await fetch(url, {
        method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'IndexSutra-link-check/0.1' }
      });
      result = { id: entry.id, url: url.href, status: response.status,
        etag: response.headers.get('etag'), lastModified: response.headers.get('last-modified') };
    } catch { result = { id: entry.id, url: url.href, status: 'network-error' }; }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  const old = baseline[entry.id];
  result.changed = !!old && old.url === result.url &&
    (old.status !== result.status || (!!old.etag && !!result.etag && old.etag !== result.etag) ||
      (!!old.lastModified && !!result.lastModified && old.lastModified !== result.lastModified));
  results.push(result);
  nextBaseline[entry.id] = result;
}
const report = { checkedAt: new Date().toISOString(), results };
await mkdir(join(root, '.cache'), { recursive: true });
await writeFile(join(root, '.cache/link-report.json'), JSON.stringify(report, null, 2) + '\n');
if (process.argv.includes('--save-baseline')) {
  await mkdir(dirname(baselinePath), { recursive: true });
  await writeFile(baselinePath, JSON.stringify(nextBaseline, null, 2) + '\n');
}
console.log('Checked ' + results.length + ' sources. Report: .cache/link-report.json');
