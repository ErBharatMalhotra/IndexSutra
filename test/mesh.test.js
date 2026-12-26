import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { meshRecords, meshRecord } from '../src/mesh.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
test('MeSH streams split XML records and decodes names', async () => {
  const xml='<DescriptorRecordSet><DescriptorRecord DescriptorClass="1"><DescriptorUI>D000001</DescriptorUI><DescriptorName><String>Cells &amp; ऊतक</String></DescriptorName><TreeNumber>A01.001</TreeNumber></DescriptorRecord></DescriptorRecordSet>';
  const chunks=[...Buffer.from(xml)].map(b=>Buffer.from([b]));
  const records=[];
  for await (const row of meshRecords(Readable.from(chunks),'descriptor')) records.push(row);
  assert.equal(records.length,1);
  const entry=meshRecord(records[0],'descriptor',2027);
  assert.equal(entry.name,'Cells & ऊतक');
  assert.equal(sourceKind(entry),'mesh');
  assert.deepEqual(validateResource(entry),[]);
  assert.deepEqual(entry.meshSource.trees,['A01.001']);
  await assert.rejects(async () => {
    for await (const row of meshRecords(Readable.from(['<DescriptorRecord><DescriptorUI>']),'descriptor')) void row;
  },/Incomplete/);
});
test('supplemental concepts retain mapped descriptor IDs', () => {
  const entry=meshRecord('<SupplementalRecordUI>C000002</SupplementalRecordUI><SupplementalRecordName><String>bevonium</String></SupplementalRecordName><DescriptorUI>*D001561</DescriptorUI>','supplemental',2027);
  assert.equal(entry.pack,'mesh-supp-2');
  assert.deepEqual(entry.meshSource.mappedDescriptors,['D001561']);
});
