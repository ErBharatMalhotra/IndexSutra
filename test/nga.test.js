import test from 'node:test';
import assert from 'node:assert/strict';
import {ngaArtwork} from '../src/nga.js';
import {sourceKind} from '../src/provenance.js';
import {packForResource} from '../public/pack-routing.js';
const revision='a'.repeat(40);
const row={objectid:'0',uuid:'example',accessioned:'1',isvirtual:'0',title:'Saint James Major',
  classification:'Painting',attribution:'Grifo di Tancredi',displaydate:'c. 1310'};
test('NGA metadata retains provenance and routes to the correct shard',()=>{
  const r=ngaArtwork(row,revision);
  assert.equal(r.url,'https://www.nga.gov/artworks/0-saint-james-major');
  assert.equal(sourceKind(r),'nga');
  assert.equal(r.ngaSource.metadataLicense,'CC0-1.0');
  const packs=[...'0123456789abcdef'].map(x=>({id:'nga-artworks-'+x,prefix:'nga-art-'}));
  assert.equal(packForResource(r.id,packs).id,r.pack);
});
test('rejects virtual, unaccessioned and invalid records',()=>{
  for(const change of [{isvirtual:'1'},{accessioned:'0'},{objectid:'../1'},{title:''}])
    assert.equal(ngaArtwork({...row,...change},revision),null);
  assert.equal(ngaArtwork(row,'unknown'),null);
});
