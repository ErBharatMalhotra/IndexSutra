import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { root, TYPES, LABELS, DOMAINS, domainOf, loadCatalog, badgeSvg } from '../src/catalog.js';
const entries = await loadCatalog();
const { readFile } = await import('node:fs/promises');
const contributors = JSON.parse(await readFile(join(root,'data','contributors.json'),'utf8'));
for (const c of contributors) if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(c.handle)) throw Error('Invalid contributor handle');
const dist = join(root, 'dist');
await rm(dist, { recursive: true, force: true });
await cp(join(root, 'public'), dist, { recursive: true });
await cp(join(root, 'third-party'), join(dist, 'third-party'), { recursive: true });
async function write(path, content) {
  const target = join(dist, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
}
const json = value => JSON.stringify(value, null, 2) + '\n';
await write('data/catalog.json', json(entries));
await write('data/contributors.json', json(contributors));
await write('api/v1/contributors.json', json(contributors.map(c => ({ ...c,
  contributions:entries.filter(e => e.contributor?.toLowerCase() === c.handle.toLowerCase()).length }))));
const browse = Object.keys(DOMAINS).map(domain => {
  const members = entries.filter(e => domainOf(e) === domain);
  const tags = new Map();
  for (const e of members) for (const tag of e.tags) {
    if ([domain,'api','curated-list'].includes(tag)) continue;
    tags.set(tag, (tags.get(tag) || 0) + 1);
  }
  return { domain, label: DOMAINS[domain], count: members.length,
    sections: [...tags].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).map(([tag,count]) => ({tag,count})) };
});
await write('data/browse.json', json(browse));
await write('data/taxonomy.json', json({ types: TYPES.map(type => ({ type, label: LABELS[type] })),
  domains: Object.entries(DOMAINS).map(([domain, label]) => ({ domain, label, count: entries.filter(e => domainOf(e) === domain).length })) }));
await write('api/v1/resources.json', json({ version: 1, count: entries.length, resources: entries }));
await write('api/v1/types.json', json(TYPES.map(type => ({ type, label: LABELS[type], count: entries.filter(e => e.type === type).length }))));
for (const domain of Object.keys(DOMAINS)) {
  const resources = entries.filter(e => domainOf(e) === domain);
  await write('api/v1/domains/' + domain + '.json', json({ count: resources.length, resources }));
}
for (const type of TYPES) {
  const resources = entries.filter(e => e.type === type);
  await write('api/v1/types/' + type + '.json', json({ count: resources.length, resources }));
}
for (const entry of entries) {
  await write('api/v1/resources/' + entry.id + '.json', json(entry));
  await write('badges/listed/' + entry.id + '.svg', badgeSvg());
}
for (const handle of new Set([...entries.map(e => e.contributor), ...contributors.map(c => c.handle)].filter(h => typeof h === 'string' && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(h)))) {
  await write('badges/contributor/' + handle.toLowerCase() + '.svg', badgeSvg('IndexSutra Contributor'));
}
await write('badges/listed.svg', badgeSvg());
const config = { repository: process.env.INDEXSUTRA_REPOSITORY || process.env.GITHUB_REPOSITORY || '' };
await write('data/config.json', json(config));
console.log('Built ' + entries.length + ' resources into dist/.');
