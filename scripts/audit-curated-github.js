import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, iterateCatalog } from '../src/catalog.js';
import { githubRepository } from '../src/quality.js';
let token = process.env.GITHUB_TOKEN;
if (!token) {
  try { token = execFileSync('gh',['auth','token'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(); } catch {}
}
if (!token) throw Error('GitHub token or authenticated gh CLI required');
// Include community submissions and legacy imports as well as curated snapshots.
// Unavailable repositories must remain eligible for later checks and recovery.
const repoSet=new Set();
for await (const entry of iterateCatalog({includeUnavailable:true})) {
  const repo=githubRepository(entry.url);
  if (repo) repoSet.add(repo);
}
const repos=[...repoSet].sort();
const target = join(root,'data/github-quality.json');
const refresh = process.argv.includes('--refresh');
let previous = {};
if (refresh) {
  try { previous = JSON.parse(await readFile(target,'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
const shard = Math.floor(Date.now()/86400000)%30;
const inShard = repo => createHash('sha256').update(repo).digest().readUInt32BE(0)%30 === shard;
const result = Object.fromEntries(repos.filter(repo => previous[repo]).map(repo => [repo,previous[repo]]));
const todo = repos.filter(repo => !previous[repo] || inShard(repo));
const checkedAt = new Date().toISOString().slice(0,10);
for (let i=0; i<todo.length; i+=40) {
  const batch = todo.slice(i,i+40);
  const fields = batch.map((repo,n) => {
    const [owner,name] = repo.split('/');
    return 'r' + n + ':repository(owner:' + JSON.stringify(owner) + ',name:' + JSON.stringify(name) +
      '){nameWithOwner visibility isArchived stargazerCount pushedAt licenseInfo{spdxId}}';
  }).join('\n');
  let response, body;
  for (let attempt=0; attempt<4; attempt++) {
    response = await fetch('https://api.github.com/graphql',{
      method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'IndexSutra-quality'},
      body:JSON.stringify({query:'query {'+fields+'}'}),signal:AbortSignal.timeout(45000)
    });
    if (response.ok) { body = await response.json(); break; }
    if (![429,502,503,504].includes(response.status) || attempt === 3) throw Error('GraphQL HTTP '+response.status);
    await new Promise(r => setTimeout(r,2000*(attempt+1)));
  }
  if (!body?.data || body.errors?.some(e => e.type !== 'NOT_FOUND' && e.extensions?.code !== 'NOT_FOUND'))
    throw Error('GraphQL query failed at batch '+i+': '+JSON.stringify(body?.errors).slice(0,300));
  batch.forEach((repo,n) => {
    const value = body.data['r'+n];
    result[repo] = !value || value.visibility !== 'PUBLIC' ? {status:'unavailable',checkedAt} : {
      status:'public',checkedAt,archived:value.isArchived,stars:value.stargazerCount,
      pushedAt:value.pushedAt,license:value.licenseInfo?.spdxId || null,canonical:value.nameWithOwner
    };
  });
  if (i % 2000 === 0) console.log('Checked '+Math.min(i+40,todo.length)+'/'+todo.length);
}
await writeFile(target,JSON.stringify(result,null,2)+'\n');
console.log('Saved '+Object.keys(result).length+' repository checks; refreshed '+todo.length);
