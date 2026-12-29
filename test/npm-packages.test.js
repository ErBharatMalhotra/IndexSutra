import test from 'node:test';
import assert from 'node:assert/strict';
import {npmPackage,refreshNpmPackage} from '../src/npm-packages.js';
import {resourceIdentifiers} from '../public/resource-identifiers.js';
import {validateResource} from '../src/catalog.js';
test('npm listings preserve declared keyword and license evidence',()=>{
 const r=npmPackage({package:{name:'@scope/example',version:'1.2.3',keywords:['typescript'],license:'MIT'}},'development','typescript');
 assert.deepEqual(validateResource(r),[]);
 assert.equal(r.npmSource.license,'MIT');
 assert.ok(resourceIdentifiers(r).includes('MIT'));
 assert.equal(npmPackage({package:{name:'example',version:'1',keywords:[]}},'development','typescript'),null);
});

test('registry refresh updates metadata while preserving listing identity and domain',()=>{
 const item=version=>({package:{name:'example',version,keywords:['typescript','security'],license:version==='1'?'MIT':'Apache-2.0'}});
 const old=npmPackage(item('1'),'development','typescript');
 const latest=npmPackage(item('2'),'security','security');
 const updated=refreshNpmPackage(old,latest);
 assert.equal(updated.id,old.id);
 assert.equal(updated.domain,'development');
 assert.equal(updated.npmSource.version,'2');
 assert.equal(updated.npmSource.license,'Apache-2.0');
 assert.equal(updated.npmSource.keyword,'typescript');
});
