import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, loadCatalog } from '../src/catalog.js';
import { readJson, writeJson } from '../src/review.js';
const token = process.env.GITHUB_TOKEN || spawnSync('gh',['auth','token'],{encoding:'utf8'}).stdout?.trim();
if (!token) throw Error('Set GITHUB_TOKEN or sign in with gh');
const file = join(root,'data','list-access.json');
const evidence = await readJson(file,{});
const targets = (await loadCatalog({select:e=>e.type==='list'})).filter(e => {
  const u = new URL(e.url), parts = u.pathname.split('/').filter(Boolean);
  return e.type === 'list' && u.hostname === 'github.com' && parts.length === 2 &&
    parts.every(p => /^[\w.-]+$/.test(p));
});
let confirmed = 0;
for (let i=0;i<targets.length;i+=40) {
  const batch = targets.slice(i,i+40);
  const names = batch.map(e => new URL(e.url).pathname.split('/').filter(Boolean));
  const fields = names.map(([owner,name],j) => 'r'+j+':repository(owner:'+JSON.stringify(owner)+',name:'+JSON.stringify(name)+'){nameWithOwner visibility isEmpty}').join(' ');
  const response = await fetch('https://api.github.com/graphql', { method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'IndexSutra-list-audit'},
    body:JSON.stringify({query:'query {'+fields+'}'}),signal:AbortSignal.timeout(30000) });
  if (!response.ok) throw Error('GitHub list audit HTTP '+response.status);
  const body = await response.json();
  if (!body.data) throw Error('GitHub list audit returned no data');
  batch.forEach((e,j) => {
    const repo = body.data['r'+j];
    if (repo?.visibility !== 'PUBLIC' || repo.isEmpty || repo.nameWithOwner.toLowerCase() !== names[j].join('/').toLowerCase()) return;
    evidence[e.id] = {url:e.url,status:200,checkedAt:new Date().toISOString().slice(0,10),method:'github-public-repository'};
    confirmed++;
  });
}
if (process.argv.includes('--save')) await writeJson(file,evidence);
console.log('Confirmed '+confirmed+' public GitHub lists of '+targets.length+' checked.');
