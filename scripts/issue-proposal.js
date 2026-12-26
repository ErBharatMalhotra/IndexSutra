import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, validateResource, canonicalUrl, iterateCatalog } from '../src/catalog.js';
import { writeProposal } from '../src/review.js';
const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
const issue = event.issue;
if (!issue || event.label?.name !== 'catalog-review') throw Error('Expected a labeled issue');
const body = String(issue.body || '');
const start = body.indexOf('{'), end = body.lastIndexOf('}');
if (start < 0 || end < start) throw Error('Issue must include a JSON resource');
const input = JSON.parse(body.slice(start,end+1));
const resource = Object.fromEntries(['id','type','domain','name','summary','url','source','tags','pricing'].filter(k => input[k] != null).map(k => [k,input[k]]));
if (resource.name?.length > 100 || resource.summary?.length > 300 || resource.tags?.length > 12) throw Error('Resource exceeds size limits');
resource.pricing = 'unknown';
resource.reviewedAt = null;
if (/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(issue.user?.login || '')) resource.contributor = issue.user.login;
const errors = validateResource(resource);
if (errors.length) throw Error(errors.join(', '));
for await (const e of iterateCatalog()) {
  if (e.id===resource.id || canonicalUrl(e.url)===canonicalUrl(resource.url)) throw Error('Duplicate resource');
}
await writeProposal(resource);
console.log('Prepared resource for maintainer review.');
