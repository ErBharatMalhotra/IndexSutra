import test from 'node:test';
import assert from 'node:assert/strict';
import {flathubApp} from '../src/flathub.js';
import {sourceKind} from '../src/provenance.js';

test('Flathub catalog preserves architecture and declared project license',()=>{
  const row=flathubApp({id:'org.example.Paint',name:'Paint',categories:['Graphics'],arches:['x86_64'],license:'GPL-3.0-only'});
  assert.equal(row.domain,'design');
  assert.equal(sourceKind(row),'flathub');
  assert.equal(row.pricing,'unknown');
  assert.equal(row.flathubSource.projectLicense,'GPL-3.0-only');
  assert.equal(row.url,'https://flathub.org/apps/org.example.Paint');
  assert.equal(flathubApp({id:'../bad',name:'Bad',arches:['x86_64']}),null);
});
