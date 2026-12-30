import test from 'node:test';
import assert from 'node:assert/strict';
import {resourcePage} from '../src/static-pages.js';

test('compact reference pages preserve links, attribution and escaping',()=>{
  const entry={id:'project-123',name:'A <project>',summary:'A summary',type:'reference',
    domain:'finance',url:'https://example.org/project',source:'https://example.org/source',
    worldBankProjectSource:{id:'P123',country:'India'}};
  const page=resourcePage(entry,[{id:'other',name:'Other'}],'https://example.org/');
  assert.match(page,/A &lt;project&gt;/);
  assert.match(page,/CC BY 4.0/);
  assert.match(page,/World Bank project P123/);
  assert.match(page,/href="other.html"/);
  assert.match(page,/href="https:\/\/example.org\/source"/);
  assert.match(page,/rel=canonical href="project-123.html"/);
});
