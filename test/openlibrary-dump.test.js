import test from 'node:test';
import assert from 'node:assert/strict';
import { subjectMap, dumpWork, RankedWorks } from '../src/openlibrary-dump.js';
import { sourceKind } from '../src/provenance.js';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
test('dump works require matching subjects and author identifiers', () => {
  const subjects=subjectMap({ai:['machine_learning'],science:['science']});
  const work={key:'/works/OL123W',title:'Machine learning',subjects:['Machine Learning'],
    authors:[{author:{key:'/authors/OL1A'}}]};
  const row=dumpWork(work,subjects,'2026-11-30');
  assert.equal(row.domain,'ai');
  assert.equal(row.url,'https://openlibrary.org/works/OL123W');
  assert.equal(sourceKind(row),'openlibrarydump');
  assert.equal(dumpWork({...work,authors:[]},subjects,'2026-11-30'),null);
  assert.equal(dumpWork({...work,subjects:['unrelated']},subjects,'2026-11-30'),null);
  assert.equal(dumpWork({...work,subjects:['Machine Learning','Science']},subjects,'2026-11-30','science').domain,'science');
});
test('bounded selection is independent of input order', () => {
  const rows=Array.from({length:100},(_,i) => ({id:'olwork-'+i,openLibraryDumpSource:{work:'OL'+i+'W'}}));
  const a=new RankedWorks(10), b=new RankedWorks(10);
  rows.forEach(r => a.add(r)); [...rows].reverse().forEach(r => b.add(r));
  assert.deepEqual(a.rows(),b.rows());
  assert.equal(a.rows().length,10);
});
test('published dump packs match the manifest and preserve work provenance', async () => {
  const manifest=JSON.parse(await readFile(new URL('../data/openlibrary-dump-manifest.json',import.meta.url),'utf8'));
  let total=0;
  for (const [domain,count] of Object.entries(manifest.domains)) {
    const bytes=await readFile(new URL('../data/indexes/olwork-'+domain+'.json.gz',import.meta.url));
    const rows=JSON.parse(gunzipSync(bytes));
    assert.equal(rows.length,count);
    assert.ok(rows.every(r => r.domain===domain && r.openLibraryDumpSource.dumpDate===manifest.dumpDate &&
      r.url==='https://openlibrary.org/works/'+r.openLibraryDumpSource.work));
    total+=count;
  }
  assert.equal(total,manifest.indexed);
});
