import test from 'node:test';
import assert from 'node:assert/strict';
import {UniqueKeys,fingerprint} from '../src/unique-keys.js';

test('fingerprint collisions are resolved using original values',()=>{
  const keys=new UniqueKeys(()=>1);
  keys.add('one');keys.add('two');
  assert.doesNotThrow(()=>keys.verify(['one','two'],'id'));
  assert.throws(()=>keys.verify(['one','two','one'],'id'),/Duplicate id: one/);
  assert.equal(fingerprint('hello'),fingerprint('hello'));
});
