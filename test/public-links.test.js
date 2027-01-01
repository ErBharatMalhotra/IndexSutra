import test from 'node:test';
import assert from 'node:assert/strict';
import {checkableUrl,checkPublicLink,createHostScheduler} from '../src/public-links.js';

test('method rejection falls back to a scheduled limited GET',async()=>{
  const calls=[];
  const result=await checkPublicLink('https://example.org/',{
    schedule:async()=>{calls.push('schedule');},
    probe:async(_url,method)=>{calls.push(method);return method==='HEAD'?405:200;}
  });
  assert.deepEqual(calls,['schedule','HEAD','schedule','GET']);
  assert.deepEqual(result,{status:200,method:'GET'});
});

test('other failures do not trigger extra requests',async()=>{
  for(const status of [200,301,403,404,429,'network-error']){
    const methods=[];
    const result=await checkPublicLink('https://example.org/',{
      probe:async(_url,method)=>{methods.push(method);return status;}
    });
    assert.deepEqual(methods,['HEAD']);
    assert.deepEqual(result,{status,method:'HEAD'});
  }
});

test('unsafe addresses are rejected and zero-delay scheduling accepts URL objects',async()=>{
  for(const url of ['http://example.org','https://127.0.0.1','https://localhost','https://user@example.org'])
    assert.equal(checkableUrl(url),null);
  await createHostScheduler(0)(new URL('https://example.org/'));
});
