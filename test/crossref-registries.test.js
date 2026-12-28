import test from 'node:test';import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
for(const [source,field] of [['funders','funderSource'],['members','memberSource']]){
 test(source+' packs match the published snapshot with unique identifiers',()=>{
  const ids=new Set(),registry=read('data/pack-registry.json');
  for(const pack of registry.filter(p=>p.source===source)){
   const rows=JSON.parse(gunzipSync(readFileSync(new URL('../data/indexes/'+pack.file,import.meta.url))));
   for(const row of rows){
    const id=row[field].id;
    assert.ok(!ids.has(id),'Duplicate '+id);ids.add(id);
    assert.equal(row.domain,pack.domain);
   }
  }
  assert.equal(ids.size,read('data/'+source+'-manifest.json').indexed);
  assert.ok(ids.size>20000);
 });
}
