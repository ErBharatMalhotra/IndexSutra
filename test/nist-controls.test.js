import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {nistControls} from '../src/nist-controls.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource,canonicalUrl} from '../src/catalog.js';
import {packForResource} from '../public/pack-routing.js';
const revision='a'.repeat(40);
test('NIST controls retain distinct links, nested enhancements and attribution',()=>{
 const catalog={metadata:{version:'5.2.0'},groups:[{id:'ac',title:'Access Control',
   controls:[{id:'ac-2',title:'Account Management',controls:[{id:'ac-2.1',title:'Automation'}]}]}]};
 const rows=nistControls(catalog,revision);
 assert.equal(rows.length,2);
 assert.notEqual(canonicalUrl(rows[0].url),canonicalUrl(rows[1].url));
 for(const row of rows){
  assert.equal(sourceKind(row),'nistcontrols');
  assert.deepEqual(validateResource(row),[]);
  assert.ok(row.source.includes(revision));
  assert.equal(packForResource(row.id,[{id:row.pack,prefix:'nist-800-53-'}]).id,row.pack);
 }
 assert.throws(()=>nistControls(catalog,'invalid'));
});
test('NIST snapshot agrees with the indexed pack',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../data/nist-controls-manifest.json',import.meta.url)));
 const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/nist-800-53-controls.json.gz',import.meta.url))));
 assert.equal(rows.length,manifest.indexed);
 assert.ok(rows.length>=800);
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 assert.ok(rows.every(r=>r.nistControlSource.revision===manifest.revision));
});
