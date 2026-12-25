import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { clinicalTrial } from '../src/clinical-trials.js';
import { sourceKind } from '../src/provenance.js';
test('clinical registration retains factual metadata and rejects invalid IDs', () => {
  const study={protocolSection:{identificationModule:{nctId:'NCT03832335',briefTitle:'Example study'},
    statusModule:{overallStatus:'RECRUITING',startDateStruct:{date:'2020-01'}},
    designModule:{studyType:'OBSERVATIONAL'},conditionsModule:{conditions:['Example condition']}}};
  const row=clinicalTrial(study);
  assert.equal(row.id,'ctgov-038-nct-03832335');
  assert.equal(row.url,'https://clinicaltrials.gov/study/NCT03832335');
  assert.equal(sourceKind(row),'clinicaltrials');
  assert.equal(row.clinicalTrialSource.status,'RECRUITING');
  assert.ok(row.aliases.includes('Example condition'));
  assert.equal(clinicalTrial({protocolSection:{}}),null);
});
test('clinical trial packs match their manifest and registry', async () => {
  const read=async path => JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
  const manifest=await read('data/clinical-trials-manifest.json');
  const registry=await read('data/pack-registry.json');
  let count=0;
  for (const pack of registry.filter(p => p.source==='clinicaltrials')) {
    const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/'+pack.file,import.meta.url))).toString());
    assert.ok(rows.every(r => r.pack===pack.id && r.domain==='health' && r.id.startsWith(pack.prefix)
      && r.url==='https://clinicaltrials.gov/study/'+r.clinicalTrialSource.id));
    count+=rows.length;
  }
  assert.equal(count,manifest.indexed);
  assert.ok(count >= manifest.reported*0.98);
});
