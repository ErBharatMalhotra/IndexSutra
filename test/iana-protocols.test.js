import test from 'node:test';
import assert from 'node:assert/strict';
import {registries,protocolRecord} from '../src/iana-protocols.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('protocol registry identities include the registry name',()=>{
 const a=protocolRecord(registries[0],{Value:'200',Description:'OK'});
 const b=protocolRecord(registries[1],{TYPE:'A',Meaning:'Host address'});
 assert.equal(sourceKind(a),'ianaprotocols');
 assert.deepEqual(validateResource(a),[]);
 assert.notEqual(a.id,b.id);
 assert.equal(protocolRecord(registries[0],{Value:'Reserved'}),null);
});
