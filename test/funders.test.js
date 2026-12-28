import test from 'node:test';import assert from 'node:assert/strict';
import {funderRecord} from '../src/funders.js';import {validateResource} from '../src/catalog.js';
test('Funder identifiers and superseded records are checked',()=>{
 const x={id:'100000001',name:'Example',uri:'https://doi.org/10.13039/100000001'};
 assert.deepEqual(validateResource(funderRecord(x)),[]);
 assert.equal(funderRecord({...x,'replaced-by':['123']}),null);
 assert.equal(funderRecord({...x,uri:'https://example.org'}),null);
});

