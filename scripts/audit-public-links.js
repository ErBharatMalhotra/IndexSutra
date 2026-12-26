import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, iterateCatalog } from '../src/catalog.js';
import { checkableUrl, probePublicUrl } from '../src/public-links.js';
import { balancedAuditQueue } from '../src/audit-queue.js';
const path = join(root,'data/public-link-checks.json');
let previous = {};
try { previous = JSON.parse(await readFile(path,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const entries=[], current=new Set();
for await (const entry of iterateCatalog({includeUnavailable:true})) {
  current.add(entry.id);
  if (!entry.pack && !entry.crossrefSource && !entry.dataciteSource && !entry.gutenbergSource &&
      !entry.worldBankSource && !entry.censusSource && !entry.rorSource) entries.push(entry);
}
const limitArg = process.argv.find(a => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.slice(8)) : 250;
if (!Number.isInteger(limit) || limit < 1 || limit > 5000) throw Error('Limit must be 1 to 5000');
const concurrencyArg = process.argv.find(a => a.startsWith('--concurrency='));
const concurrency = concurrencyArg ? Number(concurrencyArg.slice(14)) : 12;
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) throw Error('Concurrency must be 1 to 32');
const now = Date.now(), max = process.argv.includes('--all') ? Infinity : limit;
const stale = value => !value || !Number.isFinite(Date.parse(value.checkedAt)) || now - Date.parse(value.checkedAt) > 30*86400000;
const candidates = [];
for (const entry of entries) {
  // DOI records are checked against Crossref at import. Repeated HEAD requests
  // to the shared DOI resolver would only observe redirects.
  if (entry.pack || entry.crossrefSource || entry.dataciteSource || entry.gutenbergSource || entry.worldBankSource || entry.censusSource || entry.rorSource) continue;
  const url = checkableUrl(entry.url);
  if (!url || url.hostname === 'github.com' ||
      (previous[entry.id]?.url === entry.url && !stale(previous[entry.id]))) continue;
  candidates.push({entry,url,lastChecked:previous[entry.id]?.url === entry.url ? Date.parse(previous[entry.id].checkedAt) || 0 : 0});
}
const queue = balancedAuditQueue(candidates,max);
const next = { ...previous }, nextHostTime = new Map();
const sleep = ms => new Promise(r => setTimeout(r,ms));
let cursor=0, done=0;
async function worker() {
  for (;;) {
    const item = queue[cursor++];
    if (!item) return;
    const {entry,url} = item, host=url.hostname;
    const start = Math.max(Date.now(),nextHostTime.get(host) || 0);
    nextHostTime.set(host,start+1200);
    await sleep(Math.max(0,start-Date.now()));
    let status;
    status = await probePublicUrl(url);
    next[entry.id] = {url:entry.url,status,checkedAt:new Date().toISOString().slice(0,10)};
    if (++done % 100 === 0) console.log('Checked '+done+'/'+queue.length);
  }
}
await Promise.all(Array.from({length:concurrency},worker));
for (const id of Object.keys(next)) if (!current.has(id)) delete next[id];
await writeFile(path,JSON.stringify(next,null,2)+'\n');
console.log('Checked '+done+' public HTTPS links. Redirects were not followed.');
