import test from 'node:test';
import assert from 'node:assert/strict';
import {wholePackMatches} from '../public/pack-search.js';
test('only provably uniform packs can be counted without downloading',()=>{
 const p={domain:'media',source:'musicbrainz',commonTags:['music'],facets:{types:['reference']}};
 assert.equal(wholePackMatches(p,{domain:'media',type:'reference',tag:'music'}),true);
 for(const f of [{q:'artist'},{quality:'public-repo'},{pricing:'unknown'},{language:'en'},
   {tag:'other'},{type:'tool'},{domain:'science'},{source:'cran'}])
  assert.equal(wholePackMatches(p,f),false);
 assert.equal(wholePackMatches({...p,facets:{types:['reference','book']}},{type:'reference'}),false);
});
