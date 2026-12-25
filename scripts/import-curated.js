import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl, DOMAINS } from '../src/catalog.js';
import { parseCurated } from '../src/curation.js';

let token = process.env.GITHUB_TOKEN;
if (!token) {
  try { token = execFileSync('gh',['auth','token'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(); } catch {}
}
const headers = {Accept:'application/vnd.github+json','User-Agent':'IndexSutra-curated-import'};
if (token) headers.Authorization = 'Bearer ' + token;
async function request(url, json = true, authenticated = true) {
  for (let attempt=0; attempt<3; attempt++) {
    const response = await fetch(url,{headers:authenticated ? headers : {'User-Agent':'IndexSutra-curated-import'},signal:AbortSignal.timeout(45000)});
    if (response.ok) return json ? response.json() : response.text();
    if (![429,502,503,504].includes(response.status) || attempt === 2)
      throw Error(new URL(url).pathname + ': HTTP ' + response.status);
    await new Promise(resolve => setTimeout(resolve, 1500 * (attempt+1)));
  }
}
const sources = JSON.parse(await readFile(join(root,'data/source-candidates.json'),'utf8'));
if (new Set(sources.map(s => s.repo.toLowerCase())).size !== sources.length) throw Error('Duplicate source');
const fetched = new Array(sources.length);
let cursor = 0;
async function worker() {
  for (;;) {
    const index = cursor++;
    if (index >= sources.length) return;
    const source = sources[index], api = 'https://api.github.com/repos/' + source.repo;
    const repo = await request(api);
    if (!['MIT','CC0-1.0'].includes(repo.license?.spdx_id)) throw Error(source.repo + ': unsupported license ' + repo.license?.spdx_id);
    const commit = (await request(api + '/commits/' + encodeURIComponent(repo.default_branch))).sha;
    if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid revision');
    const [license, readme] = await Promise.all([
      request(api + '/license?ref=' + commit), request(api + '/readme?ref=' + commit)
    ]);
    if (license.license?.spdx_id !== repo.license.spdx_id || !license.content || !readme.path)
      throw Error(source.repo + ': license or readme needs review');
    const path = readme.path.split('/').map(encodeURIComponent).join('/');
    const markdown = await request('https://raw.githubusercontent.com/' + source.repo + '/' + commit + '/' + path, false, false);
    const records = parseCurated(markdown,{...source,readmePath:path,license:repo.license.spdx_id},commit);
    fetched[index] = {source,commit,license:repo.license.spdx_id,
      notice:Buffer.from(license.content,'base64').toString('utf8'), records};
    console.log(source.repo + ': ' + records.length);
  }
}
await Promise.all(Array.from({length:4},worker));
// Keep existing resources from every other source in the deduplication set.
const existing = new Set((await loadCatalog({includeUnavailable:true,excludeIndexes:['curated-resources.json']}))
  .map(e => canonicalUrl(e.url)));
const records = [], manifest = [];
const notices = join(root,'third-party/curated');
await mkdir(notices,{recursive:true});
for (const item of fetched) {
  let accepted = 0;
  for (const entry of item.records) {
    const key = canonicalUrl(entry.url);
    if (existing.has(key)) continue;
    existing.add(key); records.push(entry); accepted++;
  }
  const notice = item.source.repo.replace('/','--') + '-LICENSE.txt';
  await writeFile(join(notices,notice),item.notice);
  manifest.push({repo:item.source.repo,domain:item.source.domain,revision:item.commit,
    license:item.license,notice:'third-party/curated/' + notice,found:item.records.length,added:accepted,
    status:item.records.length ? 'indexed' : 'unsupported-format'});
}
// Preserve previously published links with their pinned provenance when a
// source removes them. Other sources still take precedence on duplicates.
let prior = [];
try { prior=JSON.parse(await readFile(join(root,'data/indexes/curated-resources.json'),'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
for (const entry of prior) {
  const key=canonicalUrl(entry.url);
  if (existing.has(key)) continue;
  existing.add(key);
  records.push({...entry,curatedSource:{...entry.curatedSource,retained:true}});
  let item=manifest.find(m => m.repo === entry.curatedSource.repo);
  if (!item) {
    item={repo:entry.curatedSource.repo,domain:entry.domain,revision:entry.curatedSource.revision,
      license:entry.curatedSource.license,found:0,added:0,status:'retained'};
    manifest.push(item);
  }
  item.retained=(item.retained || 0)+1;
}
if (records.length < 100) throw Error('Unexpectedly small curated import');
records.sort((a,b) => a.id.localeCompare(b.id));
const json = x => JSON.stringify(x,null,2) + '\n';
await writeFile(join(root,'data/indexes/curated-resources.json'),json(records));
await writeFile(join(root,'data/curated-manifest.json'),json(manifest));
console.log('Imported ' + records.length + ' distinct curated resource links from ' + manifest.length + ' sources');
