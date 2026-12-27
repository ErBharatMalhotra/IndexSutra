import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {musicBrainzArtist,musicBrainzArtistId} from '../src/musicbrainz.js';
import {sourceKind} from '../src/provenance.js';
test('MusicBrainz artists retain identifiers and CC0 provenance',()=>{
 const id='12345678-1234-1234-1234-123456789abc',r=musicBrainzArtist({id,name:'Example',typeId:'1'},'20261226-002605');
 assert.deepEqual(validateResource(r),[]);assert.equal(sourceKind(r),'musicbrainz');
 assert.equal(musicBrainzArtistId(r.url),id);assert.equal(r.pack,'mbartist-12');
 assert.equal(musicBrainzArtist({id,name:'Example',typeId:''},'snapshot'),null);
});
test('MusicBrainz shards match the snapshot and contain unique MBIDs',()=>{
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8')),seen=new Set();
 const packs=read('data/pack-registry.json').filter(p=>p.source==='musicbrainz');
 for(const p of packs)for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
  const id=r.musicbrainzSource.id;assert.ok(!seen.has(id));seen.add(id);assert.ok(r.id.startsWith(p.prefix));
 }
 assert.equal(seen.size,read('data/musicbrainz-manifest.json').indexed);assert.equal(packs.length,256);
});
