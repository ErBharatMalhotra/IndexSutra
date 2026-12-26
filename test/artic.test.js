import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { articArtwork } from '../src/artic.js';
import { jsonObjectStream } from '../src/json-object-stream.js';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
test('AIC imports only public-domain artwork metadata', () => {
  const input={id:4,api_model:'artworks',title:'Example',artist_title:'Artist',is_public_domain:true};
  const row=articArtwork(input);
  assert.equal(row.url,'https://www.artic.edu/artworks/4');
  assert.equal(row.articSource.publicDomain,true);
  assert.equal(articArtwork({...input,is_public_domain:false}),null);
});
test('JSON stream handles chunk boundaries and escaped braces', async () => {
  const data=Buffer.from(JSON.stringify({a:'é } \\" {'})+'\n'+JSON.stringify({b:{c:1}}));
  const chunks=Array.from(data,byte => Buffer.from([byte]));
  const result=[];
  for await (const item of jsonObjectStream(Readable.from(chunks))) result.push(item);
  assert.deepEqual(result,[{a:'é } \\" {'},{b:{c:1}}]);
});
test('AIC pack matches manifest and contains public-domain flags', async () => {
  const manifest=JSON.parse(await readFile(new URL('../data/artic-manifest.json',import.meta.url),'utf8'));
  const bytes=await readFile(new URL('../data/indexes/aic-artworks.json.gz',import.meta.url));
  const rows=JSON.parse(gunzipSync(bytes));
  assert.equal(rows.length,manifest.indexed);
  assert.ok(rows.every(r => r.articSource.publicDomain && r.domain==='arts'));
});
