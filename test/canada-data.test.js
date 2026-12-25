import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { canadaDataset } from '../src/canada-data.js';
import { sourceKind } from '../src/provenance.js';
test('Canada import only accepts public datasets with the specified licence', () => {
  const input={id:'a1218645-2f15-4c5c-9a5e-9ca2bbfeeeba',title:'Health survey',license_id:'ca-ogl-lgo',
    type:'dataset',state:'active',private:false,subject:['health_and_safety'],organization:{title:'Health Canada'}};
  const row=canadaDataset(input);
  assert.equal(row.domain,'health');
  assert.equal(canadaDataset({...input,title:'Health behaviour in school-aged children'}).domain,'health');
  assert.equal(sourceKind(row),'canada');
  assert.equal(canadaDataset({...input,license_id:'other'}),null);
  assert.equal(canadaDataset({...input,private:true}),null);
});
test('Canada packs match the source manifest and retain attribution', async () => {
  const read=async path => JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
  const manifest=await read('data/canada-manifest.json'), packs=await read('data/pack-registry.json');
  let total=0;
  for (const pack of packs.filter(p => p.source==='canada')) {
    const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/'+pack.file,import.meta.url))).toString());
    assert.equal(rows.length,manifest.domains[pack.domain]);
    assert.ok(rows.every(r => r.canadaSource.license==='OGL-Canada' && r.canadaSource.publisher &&
      r.id.startsWith(pack.prefix) && r.domain===pack.domain));
    total+=rows.length;
  }
  assert.equal(total,manifest.indexed);
});
