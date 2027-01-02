import test from 'node:test';
import assert from 'node:assert/strict';
import {ianaService} from '../src/iana-services.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('IANA service records distinguish transports and reject unassigned rows',()=>{
 const fields={'Service Name':'example','Port Number':'1234','Transport Protocol':'tcp'};
 const tcp=ianaService(fields),udp=ianaService({...fields,'Transport Protocol':'udp'});
 assert.notEqual(tcp.id,udp.id);
 assert.equal(sourceKind(tcp),'ianaservices');
 assert.deepEqual(validateResource(tcp),[]);
 assert.equal(ianaService({...fields,'Service Name':''}),null);
});
