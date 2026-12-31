import test from 'node:test';
import assert from 'node:assert/strict';
import {googleFontFamily,fontSlug} from '../src/google-fonts.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';

test('Google Fonts requires matching family, license evidence and pinned revision',()=>{
 const meta={family:'Noto Sans',isOpenSource:true,category:'Sans Serif',subsets:['latin','devanagari']};
 const revision='a'.repeat(40);
 const row=googleFontFamily(meta,'ofl',fontSlug(meta.family),revision,'OFL.txt');
 assert.ok(row);
 assert.deepEqual(validateResource(row),[]);
 assert.equal(sourceKind(row),'googlefonts');
 assert.ok(row.googleFontsSource.licenseUrl.includes(revision));
 assert.equal(googleFontFamily(meta,'ofl','other',revision,'OFL.txt'),null);
 assert.equal(googleFontFamily(meta,'ofl','notosans','main','OFL.txt'),null);
 assert.equal(googleFontFamily(meta,'ofl','notosans',revision,'LICENSE.txt'),null);
 assert.equal(googleFontFamily({...meta,isOpenSource:false},'ofl','notosans',revision,'OFL.txt'),null);
});
