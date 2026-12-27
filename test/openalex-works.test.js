import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { root, validateResource } from '../src/catalog.js';
import { selectWorkTopics, openAlexWork } from '../src/openalex-works.js';
import { sourceKind } from '../src/provenance.js';
import { resourceIdentifiers } from '../public/resource-identifiers.js';

test('OpenAlex work filtering and topic selection retain source evidence', () => {
  const item={id:'https://openalex.org/W123',doi:'https://doi.org/10.1234/ABC',
    display_name:'A study',primary_topic:{id:'https://openalex.org/T123'},
    publication_year:2024,type:'article',is_retracted:false,open_access:{is_oa:true}};
  const row=openAlexWork(item,'science');
  assert.deepEqual(validateResource(row),[]);
  assert.equal(row.url,'https://doi.org/10.1234/abc');
  assert.equal(sourceKind(row),'openalexworks');
  assert.deepEqual(resourceIdentifiers(row),['W123','10.1234/abc']);
  assert.equal(openAlexWork({...item,is_retracted:true},'science'),null);
  assert.equal(openAlexWork({...item,display_name:'Correction: A study'},'science'),null);
  const topics=[['T1','A',10],['T2','A',9],['T3','B',8]].map(([id,subfield,worksCount])=>
    ({openAlexSource:{id,subfield,worksCount}}));
  assert.deepEqual(selectWorkTopics(topics,3),['T1','T3','T2']);
});

test('published OpenAlex articles are unique and do not duplicate indexed DOIs', () => {
  const read=path=>JSON.parse(readFileSync(join(root,path)));
  const registry=read('data/pack-registry.json'), seen=new Set();
  for (const domain of Object.keys(read('data/openalex-works-manifest.json').domains)) {
    for (const prefix of ['papers-','datacite-']) {
      let rows=[];
      try { rows=read('data/indexes/'+prefix+domain+'.json'); }
      catch (error) { if (error.code!=='ENOENT') throw error; }
      for (const row of rows) {
        const doi=row.crossrefSource?.doi || row.dataciteSource?.doi;
        if (doi) seen.add(doi.toLowerCase());
      }
    }
  }
  let count=0;
  for (const pack of registry.filter(p=>p.source==='openalexworks')) {
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',pack.file))));
    for (const row of rows) {
      const doi=row.openAlexWorkSource.doi;
      assert.ok(!seen.has(doi),doi); seen.add(doi);
      assert.equal(row.domain,pack.domain); count++;
    }
  }
  assert.equal(count,read('data/openalex-works-manifest.json').indexed);
  assert.ok(count>=20000);
});
