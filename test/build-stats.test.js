import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildStats } from '../src/build-stats.js';
import { resourcePage } from '../src/static-pages.js';

test('build statistics sum files and bytes by top-level path', () => {
  const stats = createBuildStats();
  stats.record('index.html',10);
  stats.record('resources/a.html',20);
  stats.record('resources/b.html',30);
  assert.deepEqual(stats.report(),{version:1,files:3,bytes:60,groups:{
    root:{files:1,bytes:10},resources:{files:2,bytes:50}
  }});
});
test('static pages preserve official federal register link', () => {
  const page = resourcePage({id:'test',name:'Test',summary:'Summary',type:'reference',domain:'law',
    url:'https://example.org',source:'https://example.org',
    federalRegisterSource:{documentType:'Rule',publicationDate:'2025-01-01',officialPdf:'https://www.govinfo.gov/example.pdf'}},[]);
  assert.match(page,/Official PDF/);
  assert.match(page,/2025-01-01/);
});
