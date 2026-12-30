import test from 'node:test';
import assert from 'node:assert/strict';
import {pypiProject,pypiName} from '../src/pypi.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';

test('PyPI names normalize consistently and link to registry records',()=>{
  const row=pypiProject('Example_Package.Name');
  assert.equal(row.id,pypiProject('example-package-name').id);
  assert.equal(pypiName(row.url),'example-package-name');
  assert.equal(sourceKind(row),'pypi');
  assert.deepEqual(validateResource(row),[]);
  for(const name of ['../bad','bad/name','-bad','',null])assert.equal(pypiProject(name),null);
  assert.equal(pypiName('https://evil.example/project/name/'),null);
});
