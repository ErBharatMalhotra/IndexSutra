import test from 'node:test';
import assert from 'node:assert/strict';
import {clevelandArtwork} from '../src/cleveland-art.js';
import {jsonObjectStream} from '../src/json-object-stream.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';

test('Cleveland records require CC0 and retain accession evidence',()=>{
 const item={id:74228,title:'Fishmarket',accession_number:'2020.113',type:'Painting',share_license_status:'CC0'};
 const row=clevelandArtwork(item);
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'cleveland');
 assert.equal(row.url,'https://www.clevelandart.org/art/2020.113');
 assert.equal(clevelandArtwork({...item,share_license_status:'Copyrighted'}),null);
});

test('streamed JSON arrays support chunk boundaries and reject malformed framing',async()=>{
 async function* chunks(s){const b=Buffer.from(s);for(const byte of b)yield Buffer.from([byte]);}
 async function read(s){const rows=[];for await(const row of jsonObjectStream(chunks(s),{array:true}))rows.push(row);return rows;}
 assert.deepEqual(await read('[{"x":"क,}\\\""},{"y":[1,2]}]'),[{x:'क,}"'},{y:[1,2]}]);
 await assert.rejects(read('[{},]'));
 await assert.rejects(read('[{}'));
});
