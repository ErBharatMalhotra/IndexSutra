import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {cranTitles,cranPackages,cranName,cranRecord} from '../src/cran.js';
import {sourceKind} from '../src/provenance.js';
test('CRAN metadata parsing and view classification',()=>{
 const titles=cranTitles('<tr><td><a href="../../web/packages/foo/index.html">foo</a></td><td>Data &amp; Models</td></tr>');
 assert.equal(titles.get('foo'),'Data & Models');
 const fields=cranPackages('Package: foo\nVersion: 1.2\nLicense: MIT + file LICENSE\n').get('foo');
 const row=cranRecord('foo',titles.get('foo'),fields,['Finance']);
 assert.deepEqual(validateResource(row),[]);assert.equal(row.domain,'finance');assert.equal(sourceKind(row),'cran');
 assert.equal(cranName(row.url),'foo');assert.equal(cranRecord('foo','',fields),null);
});
test('CRAN packs contain distinct named packages with license and version evidence',()=>{
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8')),seen=new Set();
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='cran'))
  for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
   const s=r.cranSource;assert.ok(s.license && s.version && !seen.has(s.name.toLowerCase()));
   seen.add(s.name.toLowerCase());assert.equal(r.domain,p.domain);
  }
 assert.equal(seen.size,read('data/cran-manifest.json').indexed);assert.ok(seen.size>=18000);
});
