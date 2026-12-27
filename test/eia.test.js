import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {root,validateResource} from '../src/catalog.js';
import {eiaSeries,eiaSeriesId} from '../src/eia.js';
import {sourceKind} from '../src/provenance.js';
test('EIA series retain metadata and explicitly require an API key',()=>{
 const r=eiaSeries({series_id:'SEDS.TEICD.AK.A',name:'Example',copyright:'None',units:'Btu',f:'A'},'SEDS');
 assert.deepEqual(validateResource(r),[]);assert.equal(sourceKind(r),'eia');
 assert.equal(eiaSeriesId(r.url),'SEDS.TEICD.AK.A');assert.equal(r.access.auth,'api-key');
 assert.equal(eiaSeries({series_id:'SEDS.X.A',name:'Example',copyright:'Other'},'SEDS'),null);
});
test('EIA packs match manifest and preserve unique series IDs',()=>{
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8')),ids=new Set();
 for(const p of read('data/pack-registry.json').filter(p=>p.source==='eia'))
  for(const r of JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))))){
   const id=r.eiaSource.id;assert.ok(!ids.has(id));ids.add(id);assert.equal(r.domain,p.domain);
  }
 assert.equal(ids.size,read('data/eia-manifest.json').indexed);assert.ok(ids.size>=500000);
});
