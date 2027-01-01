import test from 'node:test';
import assert from 'node:assert/strict';
import {f1Record} from '../src/f1db.js';
import {sourceKind} from '../src/provenance.js';
import {packForResource} from '../public/pack-routing.js';
const revision='a'.repeat(40);
test('F1DB records link to matching source files and carry attribution',()=>{
  const path='src/data/seasons/2026/races/01-australia/race.yml';
  const row={id:1,year:2026,round:1,slug:'australia',name:'Australian Grand Prix',circuit:'Melbourne'};
  const r=f1Record('races',row,revision,new Set([path]));
  assert.equal(sourceKind(r),'f1db');
  assert.ok(r.url.endsWith(path));
  assert.equal(r.f1dbSource.license,'CC-BY-4.0');
  assert.equal(packForResource(r.id,[{id:'f1db-sports',prefix:'f1db-'}]).id,r.pack);
  assert.equal(f1Record('races',row,revision,new Set()),null);
});
