import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, DOMAINS } from '../src/catalog.js';
import { validateRepositories, repositoryForDomain, packUrl, sha256 } from '../src/data-repositories.js';

test('all domains and packs have exactly one pinned data repository', () => {
  const read=path=>JSON.parse(readFileSync(join(root,path),'utf8'));
  const repos=read('data/repositories.json'), packs=read('data/pack-registry.json');
  validateRepositories(repos,Object.keys(DOMAINS));
  for (const p of packs) {
    const repo=repositoryForDomain(repos,p.domain);
    assert.ok(packUrl(repo,p.file).startsWith('https://raw.githubusercontent.com/'+repo.repository+'/'+repo.revision+'/packs/'));
    assert.match(sha256(readFileSync(join(root,'data/indexes',p.file))),/^[a-f0-9]{64}$/);
  }
  assert.throws(()=>repositoryForDomain(repos,'missing'));
  assert.throws(()=>validateRepositories([...repos,repos[0]],Object.keys(DOMAINS)));
});
