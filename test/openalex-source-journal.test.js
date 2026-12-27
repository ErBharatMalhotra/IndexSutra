import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { root, validateResource } from '../src/catalog.js';
import { indexedJournal, validIssn } from '../src/openalex-source-journal.js';
import { sourceKind } from '../src/provenance.js';

test('journal records require a valid ISSN and retain scoped evidence', () => {
  assert.ok(validIssn('0009-2975'));
  assert.ok(!validIssn('0009-2976'));
  const item={id:'https://openalex.org/S123',display_name:'Example Journal',type:'journal',
    issn_l:'0009-2975',works_count:101,is_in_doaj:false,is_oa:false,
    topics:[{id:'https://openalex.org/T1',display_name:'Chemistry',count:10,
      field:{display_name:'Chemistry'},subfield:{display_name:'Organic Chemistry'}}]};
  const row=indexedJournal(item);
  assert.deepEqual(validateResource(row),[]);
  assert.equal(sourceKind(row),'openalexjournals');
  assert.equal(row.domain,'science');
  assert.equal(indexedJournal({...item,is_in_doaj:true}),null);
  assert.equal(indexedJournal({...item,issn_l:'0009-2976'}),null);
});

test('new journals do not duplicate DOAJ IDs or ISSN-L values', () => {
  const read=p=>JSON.parse(readFileSync(join(root,p)));
  const packs=read('data/pack-registry.json'), ids=new Set(), issns=new Set();let count=0;
  for (const source of ['doajjournals','openalexjournals']) for (const p of packs.filter(p=>p.source===source)) {
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',p.file))));
    for (const r of rows) {
      const s=r.openAlexIndexJournalSource || r.openAlexJournalSource;
      if (source==='openalexjournals') {
        assert.ok(validIssn(s.issn)); assert.ok(!ids.has(s.id) && !issns.has(s.issn),s.id); count++;
      }
      ids.add(s.id);if(s.issn)issns.add(s.issn);
    }
  }
  assert.equal(count,read('data/openalex-journals-manifest.json').indexed);
  assert.ok(count>=20000);
});
