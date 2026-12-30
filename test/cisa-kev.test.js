import test from 'node:test';
import assert from 'node:assert/strict';
import {parseKevFeed,enrichKev} from '../src/cisa-kev.js';

test('CISA evidence is attached only to matching NVD records',()=>{
  const vulnerabilities=Array.from({length:100},(_,i)=>({
    cveID:'CVE-2025-'+String(1000+i),dateAdded:'2025-01-01',dueDate:'2025-02-01',
    vendorProject:'Example',product:'Product',knownRansomwareCampaignUse:'Known'
  }));
  const catalog=parseKevFeed({catalogVersion:'2025.01.01',count:100,vulnerabilities});
  const row={nvdSource:{id:'CVE-2025-1000'},tags:['security']};
  assert.equal(enrichKev(row,catalog).cisaKev.ransomware,'Known');
  assert.ok(row.tags.includes('known-exploited'));
  enrichKev(row,catalog);
  assert.equal(row.tags.filter(t=>t==='known-exploited').length,1);
  assert.equal(enrichKev({nvdSource:{id:'CVE-2025-9999'},tags:[]},catalog).cisaKev,undefined);
  assert.throws(()=>parseKevFeed({catalogVersion:'x',count:101,vulnerabilities}));
  vulnerabilities[1].cveID=vulnerabilities[0].cveID;
  assert.throws(()=>parseKevFeed({catalogVersion:'x',count:100,vulnerabilities}));
});
