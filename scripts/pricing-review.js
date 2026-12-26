import { join } from 'node:path';
import { root, iterateCatalog } from '../src/catalog.js';
import { readJson, writeJson } from '../src/review.js';
const [id, pricing, source, ...note] = process.argv.slice(2);
if (!id) {
  const counts = {};
  for await (const e of iterateCatalog()) counts[e.pricing || 'unknown'] = (counts[e.pricing || 'unknown'] || 0)+1;
  console.log(JSON.stringify(counts,null,2));
} else {
  let entry;
  for await (const e of iterateCatalog()) if (e.id===id) { entry=e; break; }
  if (!entry || !['free','freemium','paid'].includes(pricing)) throw Error('Provide a resource ID and free, freemium or paid');
  const u = new URL(source);
  if (u.protocol !== 'https:' || u.username || u.password || !note.length) throw Error('Provide an HTTPS pricing source and a review note');
  const path = join(root,'data','pricing-reviews.json'), reviews = await readJson(path,{});
  reviews[id] = { url:entry.url, pricing, source:u.href, checkedAt:new Date().toISOString().slice(0,10), note:note.join(' ').slice(0,300) };
  await writeJson(path,reviews);
  console.log('Saved pricing review for '+id);
}
