import test from 'node:test';
import assert from 'node:assert/strict';
import { glottologRecord } from '../src/glottolog.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
test('Glottolog indexes languages with attribution and excludes dialects', () => {
  const row={Glottocode:'stan1293',Name:'English',Level:'language',ISO639P3code:'eng',Family_ID:'indo1319',Countries:'GB;US'};
  const revision='a'.repeat(40), names=new Map([['indo1319','Indo-European']]);
  const record=glottologRecord(row,names,revision);
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'glottolog');
  assert.equal(record.glottologSource.family,'Indo-European');
  assert.deepEqual(record.glottologSource.countries,['GB','US']);
  assert.equal(glottologRecord({...row,Level:'dialect'},names,revision),null);
  assert.equal(glottologRecord(row,names,'invalid'),null);
});
