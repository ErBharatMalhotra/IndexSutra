import test from 'node:test';
import assert from 'node:assert/strict';
import {naicsRecord,naicsParent,naicsResourceId} from '../src/naics.js';
import {packForResource} from '../public/pack-routing.js';
import {sourceKind} from '../src/provenance.js';
test('NAICS records retain industry code and route to their sector pack',()=>{
 const row=naicsRecord('111110','Soybean Farming');
 assert.equal(sourceKind(row),'naics');
 assert.equal(packForResource(row.id,[{id:row.pack,prefix:row.pack+'-'}]).id,row.pack);
 assert.equal(naicsRecord('bad','Invalid'),null);
 assert.equal(naicsRecord('31-33','Manufacturing').naicsSource.level,2);
 assert.equal(naicsRecord('111','Crop Production').naicsSource.level,3);
});
test('NAICS hierarchy resolves combined sectors and national industries',()=>{
 assert.equal(naicsParent('331111'),'33111');
 assert.equal(naicsParent('331'),'31-33');
 assert.equal(naicsParent('451'),'44-45');
 assert.equal(naicsParent('491'),'48-49');
 assert.equal(naicsParent('11'),null);
 assert.equal(naicsResourceId('31-33'),'naics-business-2022-31-33');
});
