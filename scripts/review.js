import { join } from 'node:path';
import { root, loadCatalog, canonicalUrl } from '../src/catalog.js';
import { candidateResource, readJson, writeProposal, saveDecision } from '../src/review.js';
const args = process.argv.slice(2), command = args[0] || 'list';
const data = await readJson(join(root,'.cache','candidates.json'), { candidates:[] });
const decisions = await readJson(join(root,'data','review-decisions.json'), {});
const existing = new Set((await loadCatalog({includeUnavailable:true})).map(e => canonicalUrl(e.url)));
const candidates = [];
for (const c of data.candidates || []) {
  try {
    const resource = candidateResource(c);
    if (!existing.has(resource.url) && !decisions[resource.id]) candidates.push({ ...c, id:resource.id, resource });
  } catch {}
}
if (command === 'list') {
  for (const c of candidates) console.log(c.id, c.suggestedDomain, c.suggestedType, c.name, c.url);
  console.log(candidates.length + ' pending');
} else if (command === 'propose') {
  const limit = Math.min(100, Math.max(1, Number(args[1]) || 10));
  const groups = new Map();
  for (const c of candidates) {
    const domain = c.suggestedDomain || 'general';
    if (!groups.has(domain)) groups.set(domain, []);
    groups.get(domain).push(c);
  }
  for (const group of groups.values()) group.sort((a,b) => (b.stars || 0) - (a.stars || 0));
  const balanced = [];
  while ([...groups.values()].some(g => g.length))
    for (const group of groups.values()) if (group.length) balanced.push(group.shift());
  let count = 0;
  for (const c of balanced) {
    if (count >= limit) break;
    if (existing.has(c.resource.url)) continue;
    await writeProposal(c.resource);
    existing.add(c.resource.url); count++;
  }
  console.log('Prepared ' + count + ' unreviewed records for a draft pull request.');
} else if (command === 'approve' || command === 'reject') {
  const c = candidates.find(x => x.id === args[1]);
  if (!c) throw Error('Unknown or already decided candidate ID');
  if (command === 'approve') {
    c.resource.reviewedAt = new Date().toISOString().slice(0,10);
    await writeProposal(c.resource);
  }
  await saveDecision(c.id, command === 'approve' ? 'approved' : 'rejected', args.slice(2).join(' '));
  console.log(command + ' ' + c.id);
} else throw Error('Use list, propose [limit], approve ID, or reject ID [reason]');
