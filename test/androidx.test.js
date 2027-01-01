import test from 'node:test';
import assert from 'node:assert/strict';
import {androidxArtifact} from '../src/androidx.js';
import {sourceKind} from '../src/provenance.js';
test('Maven artifacts retain coordinates and distinguish repositories',()=>{
 const row=androidxArtifact('androidx.core','core',['1.0.0','1.1.0','1.2.0-alpha01']);
 assert.equal(row.androidxSource.latest,'1.1.0');
 assert.equal(sourceKind(row),'androidx');
 const google=androidxArtifact('com.google.android.gms','play-services-base',['1.0.0'],true);
 assert.equal(sourceKind(google),'googleandroid');
 assert.equal(androidxArtifact('androidx.core','../bad',['1.0.0']),null);
});
