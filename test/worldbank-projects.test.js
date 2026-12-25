import test from 'node:test';
import assert from 'node:assert/strict';
import { worldBankProject } from '../src/worldbank-projects.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
test('World Bank projects retain multi-sector tags and source attribution', () => {
  const row={id:'P123456',project_name:'Water Project',countryshortname:'India',
    major_sector_name:'Agriculture, Fishing and Forestry,Water, Sanitation and Waste Management',
    boardapprovaldate:'2024-01-02T00:00:00Z'};
  const record=worldBankProject(row);
  assert.deepEqual(validateResource(record),[]);
  assert.equal(record.domain,'agriculture');
  assert.ok(record.tags.includes('infrastructure'));
  assert.equal(record.worldBankProjectSource.approvalDate,'2024-01-02');
  assert.equal(sourceKind(record),'worldbankprojects');
  assert.equal(worldBankProject({...row,id:'bad'}),null);
});
