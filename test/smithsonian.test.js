import test from 'node:test';
import assert from 'node:assert/strict';
import {smithsonianRecord} from '../src/smithsonian.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';

test('Smithsonian requires CC0, correct unit and an official record link',()=>{
 const raw={content:{descriptiveNonRepeating:{record_ID:'chndm_123',unit_code:'CHNDM',
  title:{content:'<i>Design</i> &amp; form'},guid:'http://n2t.net/ark:/65665/example',
  metadata_usage:{access:'CC0'}}}};
 const row=smithsonianRecord(raw,'chndm','00');
 assert.equal(row.name,'Design & form');
 assert.equal(row.url,'https://n2t.net/ark:/65665/example');
 assert.equal(sourceKind(row),'smithsonian');
 assert.deepEqual(validateResource(row),[]);
 assert.equal(smithsonianRecord(raw,'nmah','00'),null);
 assert.equal(smithsonianRecord(raw,'chndm','../'),null);
 raw.content.descriptiveNonRepeating.metadata_usage.access='Usage conditions apply';
 assert.equal(smithsonianRecord(raw,'chndm','00'),null);
 raw.content.descriptiveNonRepeating.metadata_usage.access='CC0';
 raw.content.descriptiveNonRepeating.guid='https://example.com/123';
 assert.equal(smithsonianRecord(raw,'chndm','00'),null);
});
