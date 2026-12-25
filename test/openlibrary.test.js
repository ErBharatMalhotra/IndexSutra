import test from 'node:test';
import assert from 'node:assert/strict';
import { openLibraryRecord } from '../src/openlibrary.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';

test('Open Library indexes works and bibliographic facts only', () => {
  const record = openLibraryRecord({key:'/works/OL123W',title:'  A   Study ',
    authors:[{name:'Example Author'}],first_publish_year:2001,description:'Do not copy'},'science','science');
  assert.deepEqual(validateResource(record),[]);
  assert.equal(record.url,'https://openlibrary.org/works/OL123W');
  assert.equal(record.name,'A Study');
  assert.equal(record.openLibrarySource.year,2001);
  assert.equal(sourceKind(record),'openlibrary');
  assert.ok(!JSON.stringify(record).includes('Do not copy'));
  assert.equal(openLibraryRecord({key:'/books/OL123M',title:'Edition'},'science','science'),null);
  assert.equal(openLibraryRecord({key:'/works/OL123W',title:''},'science','science'),null);
});
