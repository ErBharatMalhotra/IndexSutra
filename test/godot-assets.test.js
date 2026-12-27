import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {godotAssetId,godotRecord} from '../src/godot-assets.js';
import {sourceKind} from '../src/provenance.js';
test('Godot records retain declared license and engine version',()=>{
  const row=godotRecord({asset_id:'42',title:'Example',category:'Shaders',godot_version:'4.4',cost:'MIT'},'addon');
  assert.deepEqual(validateResource(row),[]);
  assert.equal(row.domain,'design');assert.equal(sourceKind(row),'godotassets');
  assert.equal(row.godotAssetSource.license,'MIT');assert.equal(godotAssetId(row.url),'42');
  assert.equal(godotRecord({asset_id:'bad',title:'Example'},'addon'),null);
  assert.equal(godotAssetId('https://example.com/asset-library/asset/42'),'');
});
test('Godot packs have unique IDs and match source manifest',()=>{
  const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
  const packs=read('data/pack-registry.json').filter(p=>p.source==='godotassets'),ids=new Set();
  for(const p of packs)for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
    assert.ok(!ids.has(r.godotAssetSource.id));ids.add(r.godotAssetSource.id);assert.equal(r.domain,p.domain);
  }
  assert.equal(ids.size,read('data/godot-assets-manifest.json').indexed);assert.ok(ids.size>=3000);
});
