import test from 'node:test';
import assert from 'node:assert/strict';
import {izzyApp} from '../src/izzy-on-droid.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';

test('IzzyOnDroid metadata keeps package and license with a distinct source',()=>{
 const row=izzyApp('org.example.app',{metadata:{name:{'en-US':'Example'},license:'MIT',categories:['Games']},
  versions:{a:{manifest:{versionCode:3,versionName:'1.2'}}}});
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'izzyondroid');
 assert.equal(row.domain,'mobile');
 assert.equal(row.izzySource.license,'MIT');
 assert.ok(row.url.startsWith('https://apt.izzysoft.de/fdroid/index/apk/'));
});
