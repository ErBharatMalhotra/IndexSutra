import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {licensedArticle} from '../src/crossref-licensed.js';
import {sourceKind} from '../src/provenance.js';
test('licensed articles require effective version-of-record CC BY evidence',()=>{
  const item={DOI:'10.1234/TEST',title:['Energy storage study'],type:'journal-article',
    published:{'date-parts':[[2024]]},'container-title':['Journal'],
    license:[{'content-version':'vor',URL:'https://creativecommons.org/licenses/by/4.0/'}]};
  const row=licensedArticle(item,'energy',/energy/i);
  assert.deepEqual(validateResource(row),[]);assert.equal(sourceKind(row),'crossreflicensed');
  assert.equal(licensedArticle({...item,license:[]},'energy',/energy/i),null);
  assert.equal(licensedArticle({...item,license:[{...item.license[0],'content-version':'tdm'}]},'energy',/energy/i),null);
  assert.equal(licensedArticle(item,'energy',/biology/i),null);
});
test('licensed packs have unique DOI and source evidence',()=>{
  const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
  const packs=read('data/pack-registry.json').filter(p=>p.source==='crossreflicensed'),seen=new Set();
  for(const p of packs)for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
    const s=r.crossrefLicenseSource;assert.ok(!seen.has(s.doi));seen.add(s.doi);
    assert.equal(s.version,'vor');assert.match(s.licenseUrl,/creativecommons\.org\/licenses\/by\//);
  }
  assert.equal(seen.size,read('data/crossref-licensed-manifest.json').indexed);assert.ok(packs.length>=20);
});
