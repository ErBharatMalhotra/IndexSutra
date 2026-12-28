import test from 'node:test';
import assert from 'node:assert/strict';
import {huggingFaceRecord} from '../src/hugging-face.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
test('Hub records retain access and declared license metadata',()=>{
 const r=huggingFaceRecord({id:'org/model',private:false,downloads:42,gated:'manual',tags:['license:apache-2.0']},'models');
 assert.equal(r.url,'https://huggingface.co/org/model');
 assert.equal(r.huggingFaceSource.gated,true);
 assert.equal(r.huggingFaceSource.license,'apache-2.0');
 assert.equal(sourceKind(r),'huggingface');
 assert.deepEqual(validateResource(r),[]);
});
test('private, disabled and invalid Hub records are rejected',()=>{
 for(const item of [{id:'org/model',private:true,downloads:1},{id:'../x',private:false,downloads:1},{id:'x',private:false,disabled:true,downloads:1}])
  assert.equal(huggingFaceRecord(item,'models'),null);
});
test('dataset links use the dataset namespace',()=>{
 const r=huggingFaceRecord({id:'org/data',private:false,downloads:1},'datasets');
 assert.equal(r.url,'https://huggingface.co/datasets/org/data');
 assert.equal(r.type,'dataset');
});
