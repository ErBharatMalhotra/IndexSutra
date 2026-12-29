import test from 'node:test';
import assert from 'node:assert/strict';
import {isConfirmedMissing} from '../src/catalog.js';

test('only matching HEAD and GET missing evidence removes a listing',()=>{
 const entry={url:'https://example.org/item'};
 const head={url:entry.url,status:404}, get={url:entry.url,status:410};
 assert.equal(isConfirmedMissing(entry,head,get),true);
 assert.equal(isConfirmedMissing(entry,head,{...get,status:503}),false);
 assert.equal(isConfirmedMissing(entry,head,{...get,url:'https://example.org/other'}),false);
 assert.equal(isConfirmedMissing(entry,undefined,get),false);
});
