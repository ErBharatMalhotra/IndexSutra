import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { gunzipSync } from 'node:zlib';
import { root, canonicalUrl, TYPES } from '../src/catalog.js';

test('canonical URLs deduplicate GitHub repository variants', () => {
  assert.equal(canonicalUrl('https://github.com/Owner/Repo.git/?tab=readme#top'), 'https://github.com/owner/repo');
  assert.notEqual(canonicalUrl('https://example.org/?a=1'), canonicalUrl('https://example.org/?a=2'));
});

test('built site and read-only HTTP API serve the same catalog', async () => {
  if (process.env.INDEXSUTRA_TEST_EXISTING_BUILD !== '1') {
    const build = spawnSync(process.execPath, ['scripts/build.js'], { cwd: root, encoding: 'utf8' });
    assert.equal(build.status, 0, build.stderr);
  }
  const server = spawn(process.execPath, ['scripts/serve.js'], {
    cwd: root, env: { ...process.env, PORT: '0', HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    const [output] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(90000) });
    const port = String(output).match(/localhost:(\d+)/)?.[1];
    assert.ok(port, String(output));
    const base = 'http://127.0.0.1:' + port;
    const get = path => fetch(base + path);
    assert.equal((await get('/')).status, 200);
    const all = await (await get('/api/v1/resources.json')).json();
    const filtered = await (await get('/api/v1/resources?type=project&limit=2')).json();
    assert.ok(filtered.total > 0 && filtered.resources.length <= 2);
    assert.ok(filtered.resources.every(r => r.type === 'project'));
    assert.ok(all.resources.some(r => r.id === filtered.resources[0].id));
    assert.equal((await get('/api/v1/resources?type=missing')).status, 400);
    assert.equal((await get('/api/v1/resources?domain=missing')).status, 400);
    const french = await (await get('/api/v1/resources?language=fr&limit=3')).json();
    assert.ok(french.total > 100 && french.resources.every(r => r.gutenbergSource?.language.includes('fr')));
    assert.equal((await get('/api/v1/resources?language=invalid')).status, 400);
    const indicators = await (await get('/api/v1/resources?source=worldbank&limit=3')).json();
    assert.ok(indicators.total > 1000 && indicators.resources.every(r => r.worldBankSource));
    assert.equal((await get('/api/v1/resources?source=invalid')).status, 400);
    const topic = await (await get('/api/v1/resources?domain=security&type=api&limit=5')).json();
    assert.ok(topic.resources.length > 0 && topic.resources.every(r => r.domain === 'security' && r.type === 'api'));
    assert.equal((await get('/api/v1/domains')).status, 200);
    assert.equal((await get('/api/v1/domains/security.json')).status, 200);
    const domains = await (await get('/api/v1/domains')).json();
    const shards = await Promise.all(domains.map(async d => {
      const response=await get('/data/search/' + d.domain + '.json.gz');
      assert.equal(response.status,200);
      return JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8'));
    }));
    const manifest = await (await get('/api/v2/manifest.json')).json();
    assert.equal(manifest.base.count,all.count);
    const v3 = await (await get('/api/v3/manifest.json')).json();
    assert.equal(shards.reduce((n,shard) => n+shard.length,0),manifest.total);
    assert.equal(v3.total,manifest.total + v3.packs.reduce((n,p) => n+(p.visibleCount ?? p.count),0));
    if (v3.packs.length) {
      const pack=v3.packs[0];
      const response=await get('/packs/' + pack.file);
      assert.equal(response.status,200);
      const rows=JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8'));
      assert.equal(rows.length,pack.count);
      assert.equal(rows[0].pack,pack.id);
    }
    assert.equal(manifest.total,manifest.base.count + manifest.delta.count);
    if (manifest.delta.count) {
      const part = manifest.delta.shards[0];
      const response = await get('/api/v2/' + part.path);
      const rows = JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8'));
      assert.equal(rows.length,part.count);
      assert.ok(rows.every(r => r.virtual));
      const detail = await (await get('/api/v1/resources/' + rows[0].id + '.json')).json();
      assert.equal(detail.id,rows[0].id);
    }
    assert.equal(shards.flat()[0].source, undefined);
    const preview = await (await get('/data/search-preview.json')).json();
    const reading = shards[domains.findIndex(d => d.domain === 'reading')];
    assert.ok(preview.length <= 48 && reading.length > 1000 && reading.every(r => r.domain === 'reading'));
    assert.equal((await get('/api/v1/coverage.json')).status, 200);
    assert.equal((await get('/resources/' + all.resources[0].id + '.html')).status, 200);
    assert.equal((await get('/topics/index.html')).status, 200);
    const checked = await (await get('/api/v1/resources?quality=public-repo&limit=2')).json();
    assert.ok(checked.total > 0 && checked.resources.every(r => r.repositoryHealth.status === 'public'));
    assert.equal((await get('/api/v1/resources?quality=invalid')).status, 400);
    assert.equal((await get('/api/v1/resources/missing')).status, 404);
    assert.equal((await fetch(base + '/api/v1/resources', { method: 'POST' })).status, 405);
    assert.equal((await get('/badges/listed/' + all.resources[0].id + '.svg')).status, 200);
    assert.equal((await get('/badges/listed.svg')).status, 200);
    const types = await (await get('/api/v1/types')).json();
    assert.equal(types.length, TYPES.length);
  } finally {
    server.kill();
    await once(server, 'exit').catch(() => {});
  }
});
