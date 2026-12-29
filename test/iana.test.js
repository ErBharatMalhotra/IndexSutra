import test from 'node:test';
import assert from 'node:assert/strict';
import {csvRows,mediaTypeRecord} from '../src/iana.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('IANA CSV handles quoted fields and line endings',()=>{
 assert.deepEqual(csvRows('Name,Template\r\n"a,b","application/json"\r\n'),[
  ['Name','Template'],['a,b','application/json']]);
 assert.throws(()=>csvRows('"unfinished'));
});
test('registered media types have stable IDs and official links',()=>{
 const r=mediaTypeRecord('audio/mpeg');
 assert.equal(sourceKind(r),'iana');
 assert.equal(r.domain,'media');
 assert.equal(r.id,mediaTypeRecord('audio/mpeg').id);
 assert.deepEqual(validateResource(r),[]);
 assert.equal(mediaTypeRecord('../bad'),null);
});
