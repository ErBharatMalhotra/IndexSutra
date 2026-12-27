import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { root, validateResource } from '../src/catalog.js';
import { homebrewRecord } from '../src/homebrew.js';
import { sourceKind } from '../src/provenance.js';
import { resourceIdentifiers } from '../public/resource-identifiers.js';

test('Homebrew records distinguish distribution type and avoid free claims', () => {
  const row=homebrewRecord({token:'example-game',name:['Example Game'],desc:'Puzzle game',version:'2.0'},'cask');
  assert.equal(row.domain,'gaming');
  assert.equal(row.pricing,'unknown');
  assert.equal(row.homebrewSource.kind,'cask');
  assert.equal(sourceKind(row),'homebrew');
  assert.deepEqual(resourceIdentifiers(row),['example-game']);
  assert.deepEqual(validateResource(row),[]);
  assert.equal(homebrewRecord({token:'bad/../name'},'cask'),null);
  assert.equal(homebrewRecord({name:'old',deprecated:true},'formula'),null);
});

test('all Homebrew packs contain unique distribution entries and valid links', () => {
  const read=path=>JSON.parse(readFileSync(join(root,path)));
  const packs=read('data/pack-registry.json').filter(p=>p.source==='homebrew');
  const seen=new Set(); let count=0;
  for (const p of packs) {
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))));
    for (const row of rows) {
      const {kind,token}=row.homebrewSource, key=kind+'|'+token;
      assert.ok(!seen.has(key),key); seen.add(key);
      assert.equal(row.domain,p.domain);
      assert.equal(row.url,'https://formulae.brew.sh/'+kind+'/'+encodeURIComponent(token));
      assert.equal(row.pricing,'unknown'); count++;
    }
  }
  assert.equal(count,read('data/homebrew-manifest.json').indexed);
  assert.ok(packs.length>=10 && count>=10000);
});
