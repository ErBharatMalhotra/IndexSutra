import test from 'node:test';
import assert from 'node:assert/strict';
import {resourceIdentifiers} from '../public/resource-identifiers.js';
import {searchableText,createPackFilter,packMayMatch} from '../public/pack-filter.js';
test('recent source identifiers remain discoverable through packed search',()=>{
 const rows=[
  {name:'Language',ianaLanguageSource:{code:'hi',descriptions:['Hindi'],preferred:null}},
  {name:'Control',nistControlSource:{id:'AC-2',family:'Access Control'}},
  {name:'Article',europePmcSource:{doi:'10.1234/example',author:'Example Author'}},
  {name:'Service',ianaServiceSource:{name:'example',port:1234,transport:'tcp'}},
  {name:'Scheme',ianaProtocolSource:{name:'example',kind:'uri-schemes'}}
 ];
 const queries=['Hindi','AC-2','10.1234/example','1234','uri-schemes'];
 for(let i=0;i<rows.length;i++){
  assert.ok(resourceIdentifiers(rows[i]).includes(queries[i]));
  assert.ok(searchableText(rows[i]).includes(queries[i].toLowerCase()));
  assert.ok(packMayMatch(createPackFilter([rows[i]]),queries[i]));
 }
});
