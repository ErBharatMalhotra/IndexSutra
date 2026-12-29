import test from 'node:test';
import assert from 'node:assert/strict';
import {resourceIdentifiers} from '../public/resource-identifiers.js';
test('OpenAlex topics are discoverable by field and subfield',()=>{
 const ids=resourceIdentifiers({openAlexSource:{id:'T123',field:'Computer Science',subfield:'Artificial Intelligence'}});
 assert.ok(ids.includes('T123'));
 assert.ok(ids.includes('Computer Science'));
 assert.ok(ids.includes('Artificial Intelligence'));
});
