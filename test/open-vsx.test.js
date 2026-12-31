import test from 'node:test';
import assert from 'node:assert/strict';
import {openVsxExtension} from '../src/open-vsx.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('Open VSX listings preserve identity and exclude deprecated extensions',()=>{
 const item={namespace:'Example',name:'Editor-Tool',displayName:'Editor Tool',version:'1.2.0',verified:true};
 const row=openVsxExtension(item);
 assert.equal(row.url,'https://open-vsx.org/extension/example/editor-tool');
 assert.equal(row.id,openVsxExtension({...item,namespace:'example'}).id);
 assert.equal(sourceKind(row),'openvsx');assert.deepEqual(validateResource(row),[]);
 assert.equal(openVsxExtension({...item,deprecated:true}),null);
 assert.equal(openVsxExtension({...item,namespace:'../bad'}),null);
});
