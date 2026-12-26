import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { ukDataset } from '../src/uk-data.js';
import { sourceKind } from '../src/provenance.js';
test('UK catalog accepts explicit OGL and preserves its version scope', () => {
  const input={id:'e7ac7af8-68aa-46c2-9a38-f8e9a95ad5fa',name:'example',title:'Education data',
    type:'dataset',state:'active',license_id:'uk-ogl',
    license_url:'http://reference.data.gov.uk/id/open-government-licence','theme-primary':'education',
    organization:{title:'Example publisher'}};
  const row=ukDataset(input);
  assert.equal(row.domain,'education');
  assert.equal(ukDataset({...input,'theme-primary':'health',title:'School education health survey'}).domain,'health');
  assert.equal(ukDataset({...input,'theme-primary':'',title:'River water quality monitoring'}).domain,'environment');
  assert.equal(ukDataset({...input,'theme-primary':'',title:'Geophysical survey grids'}).domain,'geology');
  assert.equal(row.ukDataSource.license,'OGL-UK');
  assert.equal(sourceKind(row),'ukdata');
  assert.equal(ukDataset({...input,license_id:'other-closed'}),null);
  assert.equal(ukDataset({...input,license_url:'https://example.org/'}),null);
});
test('UK packs match manifest and preserve publisher attribution', async () => {
  const read=async path => JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
  const manifest=await read('data/uk-data-manifest.json'), packs=await read('data/pack-registry.json');
  let count=0;
  for (const pack of packs.filter(p => p.source==='ukdata')) {
    const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/'+pack.file,import.meta.url))).toString());
    assert.equal(rows.length,manifest.domains[pack.domain]);
    assert.ok(rows.every(r => r.ukDataSource.publisher && r.id.startsWith(pack.prefix) &&
      ['OGL-UK','OGL-UK-3.0'].includes(r.ukDataSource.license)));
    count+=rows.length;
  }
  assert.equal(count,manifest.indexed);
});
