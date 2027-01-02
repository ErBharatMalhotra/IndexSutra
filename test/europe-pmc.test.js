import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {europePmcArticle,pmcQueries} from '../src/europe-pmc.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
import {packForResource} from '../public/pack-routing.js';
const item={id:'123456',source:'MED',doi:'10.1234/example',title:'Example article',
 license:'cc by',isOpenAccess:'Y',pubTypeList:{pubType:['Journal Article']},pubYear:'2026'};
test('Europe PMC accepts only licensed, non-retracted research citations',()=>{
 const row=europePmcArticle(item,'health');
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'europepmc');
 assert.equal(packForResource(row.id,[{id:'epmc-health',prefix:'epmc-health-'}]).id,row.pack);
 for(const change of [{license:'cc by-nc'},{isRetracted:'Y'},{isOpenAccess:'N'},
  {pubTypeList:{pubType:['Editorial']}},{doi:''},{source:'PPR'}])
  assert.equal(europePmcArticle({...item,...change},'health'),null);
});
test('Europe PMC packs match counts and retain unique licensed DOIs',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../data/europe-pmc-manifest.json',import.meta.url)));
 const seen=new Set();
 for(const domain of Object.keys(pmcQueries)){
  const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/epmc-'+domain+'.json.gz',import.meta.url))));
  assert.equal(rows.length,manifest.domains[domain].indexed);
  for(const row of rows){
   assert.ok(!seen.has(row.europePmcSource.doi));
   seen.add(row.europePmcSource.doi);
   assert.ok(['CC BY','CC0'].includes(row.europePmcSource.license));
  }
 }
 assert.equal(seen.size,manifest.indexed);
});
