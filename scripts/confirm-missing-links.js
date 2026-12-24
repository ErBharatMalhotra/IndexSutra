import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { checkableUrl, probePublicUrl } from '../src/public-links.js';
const path = join(root,'data/confirmed-missing.json');
const checks = JSON.parse(await readFile(join(root,'data/public-link-checks.json'),'utf8'));
let confirmations = {};
try { confirmations = JSON.parse(await readFile(path,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const today = new Date().toISOString().slice(0,10);
const todo = Object.entries(checks).filter(([id,c]) => [404,410].includes(c.status) &&
  (!confirmations[id] || confirmations[id].url !== c.url || Date.now()-Date.parse(confirmations[id].checkedAt)>30*86400000));
const hostTimes = new Map(), sleep = ms => new Promise(r => setTimeout(r,ms));
let cursor=0, confirmed=0;
async function worker() {
  for (;;) {
    const pair = todo[cursor++];
    if (!pair) return;
    const [id,item] = pair;
    const url = checkableUrl(item.url);
    if (!url) continue;
    const at = Math.max(Date.now(),hostTimes.get(url.hostname) || 0);
    hostTimes.set(url.hostname,at+1200);
    await sleep(Math.max(0,at-Date.now()));
    const status = await probePublicUrl(url,'GET');
    if ([404,410].includes(status)) {
      confirmations[id] = {url:item.url,status,checkedAt:today}; confirmed++;
    } else delete confirmations[id];
  }
}
await Promise.all(Array.from({length:8},worker));
for (const id of Object.keys(confirmations))
  if (!checks[id] || checks[id].url !== confirmations[id].url || ![404,410].includes(checks[id].status)) delete confirmations[id];
await writeFile(path,JSON.stringify(confirmations,null,2)+'\n');
console.log('Confirmed '+confirmed+' missing links by GET of '+todo.length+' HEAD failures');
