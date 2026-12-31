import test from 'node:test';
import assert from 'node:assert/strict';
import {wordpressPlugin} from '../src/wordpress-plugins.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';

test('WordPress listings use declared tags and retain prior classification',()=>{
 const item={slug:'example-plugin',name:'Example &amp; Tools',version:'1.2',tags:{security:'Security'},
  last_updated:'2026-01-01',active_installs:100};
 const row=wordpressPlugin(item);
 assert.equal(row.domain,'security');
 assert.equal(row.name,'Example & Tools');
 assert.equal(sourceKind(row),'wordpressplugins');
 assert.deepEqual(validateResource(row),[]);
 assert.equal(wordpressPlugin(item,'design').domain,'design');
 assert.equal(wordpressPlugin({...item,slug:'../bad'}),null);
});
