import test from 'node:test';
import assert from 'node:assert/strict';
import {languageSubtags} from '../src/language-subtags.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('language registry retains historical status and distinct record types',()=>{
 const rows=languageSubtags('File-Date: 2026-01-01\n%%\nType: language\nSubtag: iw\nDescription: Hebrew\nDeprecated: 1989-01-01\nPreferred-Value: he\n%%\nType: region\nSubtag: IL\nDescription: Israel');
 assert.equal(rows.length,2);
 assert.equal(rows[0].ianaLanguageSource.preferred,'he');
 assert.equal(sourceKind(rows[0]),'ianalanguage');
 assert.deepEqual(validateResource(rows[0]),[]);
 assert.notEqual(rows[0].id,rows[1].id);
});
