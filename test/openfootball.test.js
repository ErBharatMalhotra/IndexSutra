import test from 'node:test';
import assert from 'node:assert/strict';
import {footballDataset} from '../src/openfootball.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
import {resourceIdentifiers} from '../public/resource-identifiers.js';

test('OpenFootball league-season datasets retain source and license evidence',()=>{
 const row=footballDataset({path:'2025-26/en.1.json',name:'English Premier League 2025/26',matches:380});
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'openfootball');
 assert.equal(row.openFootballSource.matches,380);
 assert.ok(resourceIdentifiers(row).includes('Public Domain'));
 assert.equal(footballDataset({path:'../secret.json',name:'x',matches:1}),null);
});
