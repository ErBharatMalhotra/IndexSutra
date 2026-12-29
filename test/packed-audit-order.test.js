import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedAuditPacks} from '../src/packed-audit-order.js';
test('daily ordering rotates sources independently of shard counts',()=>{
 const packs=[...Array.from({length:50},(_,i)=>({id:'a'+i,source:'a'})),{id:'b0',source:'b'}];
 assert.equal(orderedAuditPacks(packs,0)[0].source,'a');
 assert.equal(orderedAuditPacks(packs,1)[0].source,'b');
 assert.deepEqual(orderedAuditPacks(packs,1),orderedAuditPacks(packs,1));
 assert.deepEqual(orderedAuditPacks([],1),[]);
});
