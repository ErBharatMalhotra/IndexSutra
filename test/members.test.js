import test from 'node:test';import assert from 'node:assert/strict';
import{memberRecord}from'../src/members.js';import{validateResource}from'../src/catalog.js';
import{sourceKind}from'../src/provenance.js';
test('Crossref members retain identifiers without claiming quality',()=>{
 const r=memberRecord({id:123,'primary-name':'Example',counts:{'total-dois':42}});
 assert.deepEqual(validateResource(r),[]);assert.equal(sourceKind(r),'members');
 assert.equal(r.memberSource.doiCount,42);assert.equal(memberRecord({id:'bad'}),null);
});
