import test from 'node:test';
import assert from 'node:assert/strict';
import {obsidianPlugin} from '../src/obsidian.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('Obsidian requires valid identifiers and pinned evidence',()=>{
 const item={id:'obsidian-git',name:'Git',repo:'vinzent03/obsidian-git'},sha='a'.repeat(40);
 const row=obsidianPlugin(item,sha);
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'obsidian');
 assert.equal(obsidianPlugin({...item,id:'../bad'},sha),null);
 assert.equal(obsidianPlugin(item,'master'),null);
});
