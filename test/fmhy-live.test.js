import test from 'node:test';
import assert from 'node:assert/strict';
import { fmhyPages, fmhyUrl, parseFmhyLive } from '../public/fmhy-live.js';

test('live FMHY explorer extracts safe links with headings and deduplication', () => {
  const groups=parseFmhyLive('# Tools\n* ⭐ **[Example](https://example.org/)**\n* [Again](https://example.org/)\n* [Bad](https://user:pass@example.net/)\n* [Discord](https://discord.com/)\n* [Script](javascript:alert(1))','Misc');
  assert.equal(groups.length,1);
  assert.deepEqual(groups[0].resources,[{name:'Example',url:'https://example.org/'}]);
  assert.equal(fmhyPages.length,14);
  assert.throws(() => fmhyUrl('../other'));
});
