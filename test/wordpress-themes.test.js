import test from 'node:test';
import assert from 'node:assert/strict';
import {wordpressTheme} from '../src/wordpress-themes.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('WordPress themes preserve declared metadata and reject invalid slugs',()=>{
 const row=wordpressTheme({slug:'example',name:'Example',version:'1.2',requires_php:'7.4',is_commercial:true});
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'wordpressthemes');
 assert.equal(row.wordpressThemeSource.commercial,true);
 assert.equal(row.wordpressThemeSource.requiresPhp,'7.4');
 assert.equal(wordpressTheme({slug:'../bad',name:'Bad'}),null);
});
