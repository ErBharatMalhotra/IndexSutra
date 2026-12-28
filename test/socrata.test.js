import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMAINS,validateResource} from '../src/catalog.js';
import {socrataTopics,socrataRecord} from '../src/socrata.js';
import {sourceKind} from '../src/provenance.js';
const item={resource:{id:'9k2y-kqxn',name:'Education Directory',type:'dataset',provenance:'official',attribution:'State agency'},
 metadata:{domain:'data.ct.gov',license:'Creative Commons Attribution 4.0 International'}};
test('every catalog domain has a Socrata discovery query',()=>{
 assert.deepEqual(Object.keys(socrataTopics).sort(),Object.keys(DOMAINS).sort());
});
test('official licensed records retain attribution and validate',()=>{
 const r=socrataRecord(item,'education','education');
 assert.equal(sourceKind(r),'socrata');
 assert.equal(r.socrataSource.publisher,'State agency');
 assert.equal(r.socrataSource.licenseUrl,'https://creativecommons.org/licenses/by/4.0/');
 assert.deepEqual(validateResource(r),[]);
});
test('unknown rights, private hosts and mismatched titles are rejected',()=>{
 for(const change of [{license:'See Terms of Use'},{domain:'example.com'}])
  assert.equal(socrataRecord({...item,metadata:{...item.metadata,...change}},'education','education'),null);
 assert.equal(socrataRecord(item,'sports','sports'),null);
 assert.equal(socrataRecord({...item,resource:{...item.resource,provenance:'community'}},'education','education'),null);
});
