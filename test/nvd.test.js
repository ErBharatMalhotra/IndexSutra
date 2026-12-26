import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { nvdItems, nvdRecord } from '../src/nvd.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';

test('NVD streaming handles split markers, UTF-8 and escaped braces', async () => {
  const items=[{cve:{id:'CVE-2024-1234',description:'हिंदी { \\"'}},{cve:{id:'CVE-2024-5678'}}];
  const bytes=Buffer.from(JSON.stringify({format:'NVD',vulnerabilities:items}));
  const chunks=Array.from(bytes, b => Buffer.from([b]));
  const actual=[];
  for await (const item of nvdItems(Readable.from(chunks))) actual.push(item);
  assert.deepEqual(actual,items);
  await assert.rejects(async () => {
    for await (const item of nvdItems(Readable.from(['{"vulnerabilities":[{"cve":'])) ) void item;
  }, /Incomplete/);
});

test('NVD records retain evidence and omit rejected entries', () => {
  const cve={id:'CVE-2024-1234',published:'2024-01-02T00:00:00.000',
    lastModified:'2024-01-03T00:00:00.000',vulnStatus:'Analyzed',
    metrics:{cvssMetricV31:[{cvssData:{version:'3.1',baseScore:8.1,baseSeverity:'HIGH'}}]},
    weaknesses:[{description:[{value:'CWE-79'},{value:'NVD-CWE-noinfo'}]}]};
  const row=nvdRecord({cve},2024);
  assert.deepEqual(validateResource(row),[]);
  assert.equal(sourceKind(row),'nvd');
  assert.equal(row.nvdSource.cvssScore,8.1);
  assert.deepEqual(row.nvdSource.weaknesses,['CWE-79']);
  assert.equal(nvdRecord({cve:{...cve,vulnStatus:'Rejected'}},2024),null);
});
