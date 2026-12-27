import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { root, validateResource } from '../src/catalog.js';
import { addonRecord, addonSlug } from '../src/mozilla-addons.js';
import { sourceKind } from '../src/provenance.js';

test('Mozilla extensions require public versions and retain license evidence', () => {
  const item={id:123,slug:'example',name:{'en-US':'Example'},type:'extension',status:'public',
    current_version:{version:'1.0',file:{status:'public'},license:{slug:'MIT'}}};
  const row=addonRecord(item,'privacy-security');
  assert.deepEqual(validateResource(row),[]);
  assert.equal(sourceKind(row),'mozillaaddons');
  assert.equal(row.domain,'security');
  assert.equal(row.mozillaAddonSource.license,'MIT');
  assert.equal(addonSlug('https://addons.mozilla.org/en-US/firefox/addon/example/'),'example');
  assert.equal(addonRecord({...item,is_experimental:true},'privacy-security'),null);
  assert.equal(addonRecord({...item,current_version:{file:{status:'disabled'}}},'privacy-security'),null);
});

test('published Mozilla packs match manifest and have unique IDs and slugs', () => {
  const read=p=>JSON.parse(readFileSync(join(root,p)));
  const packs=read('data/pack-registry.json').filter(p=>p.source==='mozillaaddons');
  const ids=new Set(), slugs=new Set();
  for (const pack of packs) {
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',pack.file))));
    for (const row of rows) {
      const {id,slug}=row.mozillaAddonSource;
      assert.ok(!ids.has(id) && !slugs.has(slug),slug);
      ids.add(id);slugs.add(slug);assert.equal(row.domain,pack.domain);
    }
  }
  assert.equal(ids.size,read('data/mozilla-addons-manifest.json').indexed);
  assert.ok(ids.size>=1000 && packs.length>=8);
});
