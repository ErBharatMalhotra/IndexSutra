import test from 'node:test';
import assert from 'node:assert/strict';
import { federalRegisterRecord } from '../src/federal-register.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';

test('Federal Register records distinguish rules and official PDFs', () => {
  const doc = {document_number:'2025-12345',title:'Example rule',type:'Rule',publication_date:'2025-06-01',
    html_url:'https://www.federalregister.gov/documents/2025/06/01/2025-12345/example',
    pdf_url:'https://www.govinfo.gov/content/pkg/FR-2025-06-01/pdf/2025-12345.pdf'};
  const record = federalRegisterRecord(doc,'environmental-protection-agency');
  assert.deepEqual(validateResource(record),[]);
  assert.equal(record.domain,'environment');
  assert.equal(record.federalRegisterSource.officialPdf,doc.pdf_url);
  assert.equal(sourceKind(record),'federalregister');
  assert.equal(federalRegisterRecord({...doc,type:'Notice'},'energy-department'),null);
});
