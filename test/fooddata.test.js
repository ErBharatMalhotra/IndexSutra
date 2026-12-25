import test from 'node:test';
import assert from 'node:assert/strict';
import { zipCsv } from '../src/zip-entry.js';
import { foodDataRecord } from '../src/fooddata.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';

test('read only named ZIP members with checksum verification', () => {
  const bytes=Buffer.from('UEsDBBQAAAAIAFxcmV0cmzSOHwAAAB0AAAAPAAAAZm9sZGVyL2Zvb2QuY3N2S0tJjs9M0UlJLU4uyiwoyczP4zI0MtZxLCjISeUCAFBLAQIUABQAAAAIAFxcmV0cmzSOHwAAAB0AAAAPAAAAAAAAAAAAAACAAQAAAABmb2xkZXIvZm9vZC5jc3ZQSwUGAAAAAAEAAQA9AAAATAAAAAAA','base64');
  assert.equal(zipCsv(bytes,'food.csv'),'fdc_id,description\\n123,Apple\\n'.replaceAll('\\n','\n'));
  assert.throws(() => zipCsv(bytes,'missing.csv'));
  const broken=Buffer.from(bytes); broken[50] ^= 1;
  assert.throws(() => zipCsv(broken,'food.csv'));
});
test('FoodData records retain dataset provenance', () => {
  const row={fdc_id:'123',data_type:'foundation_food',description:'Apple',publication_date:'2025-01-01'};
  const record=foodDataRecord(row,'Fruits','foundation_food');
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'fooddata');
  assert.equal(record.foodDataSource.category,'Fruits');
  assert.equal(foodDataRecord(row,'Fruits','sr_legacy_food'),null);
});
