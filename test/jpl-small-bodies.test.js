import test from 'node:test';
import assert from 'node:assert/strict';
import {smallBodyRecord} from '../src/jpl-small-bodies.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
import {resourceIdentifiers} from '../public/resource-identifiers.js';

test('JPL named objects retain permanent identifiers and classification',()=>{
 const fields=['spkid','full_name','name','kind','class'];
 const row=smallBodyRecord(fields,[20000001,'  1 Ceres (A801 AA)','Ceres','an','MBA']);
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'jplsmallbodies');
 assert.equal(row.url,'https://ssd-api.jpl.nasa.gov/sbdb.api?spk=20000001');
 assert.ok(resourceIdentifiers(row).includes('20000001'));
 assert.equal(smallBodyRecord(fields,[20000001,'1 Ceres',null,'an','MBA']),null);
});
