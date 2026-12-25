import { execFileSync } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, DOMAINS } from '../src/catalog.js';

// Discovery produces a review file only. Import still requires an approved
// source-candidates entry and a pinned MIT or CC0 license.
const terms={
  productivity:'productivity',security:'security',sports:'sports',gaming:'gamedev',
  law:'legal',engineering:'engineering',travel:'travel',lifestyle:'lifestyle',
  design:'design',mobile:'android',data:'data-science',infrastructure:'devops',
  business:'business',finance:'finance',health:'healthcare',education:'education',
  agriculture:'agriculture',transport:'transport',energy:'energy',food:'cooking',
  languages:'language-learning',history:'history',arts:'art'
};
const existing=new Set(JSON.parse(await readFile(join(root,'data/source-candidates.json'),'utf8'))
  .map(s => s.repo.toLowerCase()));
const token=process.env.GITHUB_TOKEN || execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const proposals=[];
for (const [domain,term] of Object.entries(terms)) {
  if (!Object.hasOwn(DOMAINS,domain)) throw Error('Unknown domain');
  const url=new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q','awesome ' + term + ' in:name archived:false fork:false license:mit');
  url.searchParams.set('sort','stars'); url.searchParams.set('per_page','15');
  const response=await fetch(url,{headers:{Authorization:'Bearer ' + token,Accept:'application/vnd.github+json',
    'User-Agent':'IndexSutra-source-discovery'},signal:AbortSignal.timeout(60000)});
  if (!response.ok) throw Error('GitHub search ' + domain + ': ' + response.status);
  const data=await response.json();
  for (const r of data.items || []) {
    if (existing.has(r.full_name.toLowerCase()) || r.license?.spdx_id !== 'MIT' || r.archived || r.fork) continue;
    proposals.push({repo:r.full_name,domain,stars:r.stargazers_count,description:r.description || '',
      pushedAt:r.pushed_at,license:r.license.spdx_id});
  }
  await new Promise(resolve => setTimeout(resolve,2300));
}
await mkdir(join(root,'.cache'),{recursive:true});
await writeFile(join(root,'.cache/curated-proposals.json'),JSON.stringify(proposals,null,2)+'\n');
console.log('Review ' + proposals.length + ' candidates in .cache/curated-proposals.json');
