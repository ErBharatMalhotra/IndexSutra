import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRfcIndex } from '../src/rfc.js';
import { validateResource } from '../src/catalog.js';
import { parseCurated } from '../src/curation.js';
test('RFC index preserves status, year and obsolescence', () => {
  const [r]=parseRfcIndex('<rfc-entry><doc-id>RFC123</doc-id><title>TLS &amp; Security</title><date><year>2020</year></date><current-status>HISTORIC</current-status><obsoleted-by><doc-id>RFC456</doc-id></obsoleted-by></rfc-entry>');
  assert.deepEqual(validateResource(r),[]);
  assert.equal(r.domain,'security');
  assert.equal(r.rfcSource.year,'2020');
  assert.deepEqual(r.rfcSource.obsoletedBy,['RFC456']);
  assert.match(r.name,/TLS & Security/);
});
test('licensed resource tables use the resource title and destination', () => {
  const [r]=parseCurated('| Example Dataset | [Paper](https://example.org/paper) | [Code](https://github.com/example/code) |',
    {repo:'example/list',domain:'law',type:'reference',format:'resource-table',virtual:true,license:'MIT'},'a'.repeat(40));
  assert.equal(r.name,'Example Dataset');
  assert.equal(r.url,'https://github.com/example/code');
  assert.equal(r.virtual,true);
});
