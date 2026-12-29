import test from 'node:test';
import assert from 'node:assert/strict';
import {npmPackage} from '../src/npm-packages.js';
import {resourceIdentifiers} from '../public/resource-identifiers.js';
import {validateResource} from '../src/catalog.js';
test('npm listings preserve declared keyword and license evidence',()=>{
 const r=npmPackage({package:{name:'@scope/example',version:'1.2.3',keywords:['typescript'],license:'MIT'}},'development','typescript');
 assert.deepEqual(validateResource(r),[]);
 assert.equal(r.npmSource.license,'MIT');
 assert.ok(resourceIdentifiers(r).includes('MIT'));
 assert.equal(npmPackage({package:{name:'example',version:'1',keywords:[]}},'development','typescript'),null);
});
