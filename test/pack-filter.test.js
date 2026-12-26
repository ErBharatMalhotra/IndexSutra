import test from 'node:test';
import assert from 'node:assert/strict';
import { createPackFilter, packMayMatch, searchableText } from '../public/pack-filter.js';
import { packSearchRow } from '../public/pack-search.js';
test('pack filters never reject a substring in searchable catalog fields', () => {
  const rows=[
    {name:'Hindi भाषा',summary:'Research on astronomy',type:'reference',domain:'science',tags:['space'],aliases:['星空']},
    {name:'Café Águila',summary:'Aİ voice agent',type:'tool',domain:'ai',tags:['voice'],aliases:['Speech tools']},
    {name:'Long title',summary:'Example',type:'book',domain:'reading',tags:[]}
  ];
  const filter=createPackFilter(rows);
  for (const [index,row] of rows.entries()) {
    const text=searchableText(packSearchRow(row,{orderBase:0,source:'test'},index));
    for (const word of text.split(/\s+/)) for (let start=0;start<word.length;start++)
      for (let end=start+3;end<=word.length;end++)
        assert.ok(packMayMatch(filter,word.slice(start,end)),word.slice(start,end));
  }
  assert.equal(packMayMatch(filter,'astronomy voice'),true);
  assert.equal(packMayMatch(undefined,'anything'),true);
  assert.equal(packMayMatch(filter,'zzzzzzqqqqqq'),false);
});

test('duplicate lookup can prune by URL without changing search text', () => {
  const row={name:'Example',url:'https://example.org/path/unique-123'};
  const filter=createPackFilter([row]);
  assert.ok(packMayMatch(filter,row.url));
  assert.ok(!searchableText(row).includes(row.url));
});
