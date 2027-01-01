import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { root, TYPES, LABELS, DOMAINS, domainOf, loadCatalog, badgeSvg } from '../src/catalog.js';
import { resourcePage, topicPage, topicsIndex, sitemap, html } from '../src/static-pages.js';
import { bookLanguages } from '../src/gutenberg.js';
import { sourceKind, SOURCES } from '../src/provenance.js';
import { resourceBucket, isVirtualResource } from '../public/resource-buckets.js';
import { createBuildStats, recordCopiedFiles } from '../src/build-stats.js';
import { scanPackedBuild } from '../src/packed-build.js';
import { assertSourceCounts } from '../src/source-counts.js';
import { resourceIdentifiers } from '../public/resource-identifiers.js';
import { qualityPage } from '../src/quality-report.js';
import { hydratePacks } from './hydrate-packs.js';
import { repositoryForDomain, packUrl } from '../src/data-repositories.js';
const { readFile } = await import('node:fs/promises');
await hydratePacks();
const dataRepositories = JSON.parse(await readFile(join(root,'data','repositories.json'),'utf8'));
const packRegistry = JSON.parse(await readFile(join(root,'data','pack-registry.json'),'utf8'));
const entries = await loadCatalog({excludeIndexes:packRegistry.map(p=>p.file)});
if (entries.some(e=>e.pack)) throw Error('Unregistered catalog pack');
const packed = await scanPackedBuild(entries,packRegistry);
const expectedSources={};
expectedSources.f1db=JSON.parse(await readFile(join(root,'data/f1db-manifest.json'),'utf8'));
const nycManifest=JSON.parse(await readFile(join(root,'data/nyc-parks-manifest.json'),'utf8'));
expectedSources.nycparks={indexed:nycManifest.indexed};
expectedSources.nycsports={indexed:nycManifest.sportsIndexed};
expectedSources.nga=JSON.parse(await readFile(join(root,'data/nga-manifest.json'),'utf8'));
expectedSources.nrhp=JSON.parse(await readFile(join(root,'data/nrhp-manifest.json'),'utf8'));
expectedSources.planetarynames=JSON.parse(await readFile(join(root,'data/planetary-names-manifest.json'),'utf8'));
for(const [source,file] of Object.entries({smithsonian:'smithsonian',wordpressplugins:'wordpress-plugins',wordpressthemes:'wordpress-themes',obsidian:'obsidian',googlefonts:'google-fonts',openstax:'openstax',mitocw:'mit-ocw',androidx:'androidx',googleandroid:'googleandroid',firebase:'firebase',ukbills:'uk-bills'})){
  expectedSources[source]=JSON.parse(await readFile(join(root,'data',file+'-manifest.json'),'utf8'));
}
assertSourceCounts(packed.packs,expectedSources);
const legacyEntries = entries.filter(e => !isVirtualResource(e));
const virtualEntries = entries.filter(e => isVirtualResource(e) && !e.pack);
const contributors = JSON.parse(await readFile(join(root,'data','contributors.json'),'utf8'));
const remotePacks = process.env.INDEXSUTRA_PACK_REMOTE === '1';
for (const c of contributors) if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(c.handle)) throw Error('Invalid contributor handle');
const dist = join(root, 'dist');
await rm(dist, { recursive: true, force: true });
await cp(join(root, 'public'), dist, { recursive: true });
await cp(join(root, 'third-party'), join(dist, 'third-party'), { recursive: true });
const buildStats = createBuildStats();
await recordCopiedFiles(buildStats,join(root,'public'),'');
await recordCopiedFiles(buildStats,join(root,'third-party'),'third-party');
async function write(path, content) {
  const target = join(dist, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
  buildStats.record(path,Buffer.byteLength(content));
}
const json = value => JSON.stringify(value, null, 2) + '\n';
const {packs,filters:packFilters}=packed;
for (const spec of packRegistry) {
  if (!/^[a-z0-9-]+$/.test(spec.id) || !/^[a-z0-9-]+\.json\.gz$/.test(spec.file) ||
      !Object.hasOwn(DOMAINS,spec.domain) || !Object.hasOwn(SOURCES,spec.source)) throw Error('Invalid pack registry');
  const url = remotePacks
    ? packUrl(repositoryForDomain(dataRepositories,spec.domain),spec.file)
    : './packs/' + spec.file;
  packs.find(p=>p.id===spec.id).url=url;
  if (!remotePacks) await write('packs/' + spec.file,await readFile(join(root,'data/indexes',spec.file)));
}
await write('data/packs.json',json(packs));
await write('data/ukdata-redirects.json',await readFile(join(root,'data/ukdata-redirects.json')));
await write('data/pack-filters.json.gz',gzipSync(JSON.stringify(packFilters)));
await write('data/pack-overlays.json.gz',gzipSync(JSON.stringify(packed.overlays)));
// Packed records already carry their search fields in the pack itself.
const staticSearch = [];
for (const [order,e] of entries.entries()) {
  if (e.pack) continue;
  staticSearch.push({
  order,virtual:e.virtual || undefined,
  id:e.id,name:e.name,summary:e.summary,url:e.url,type:e.type,domain:domainOf(e),tags:e.tags,aliases:e.aliases,
    identifiers:resourceIdentifiers(e),
  languages:e.gutenbergSource ? bookLanguages(e.gutenbergSource.language) : undefined,
  sourceKind:sourceKind(e),
  pricing:e.pricing,reviewedAt:e.reviewedAt,contributor:e.contributor,
  pricingEvidence:e.pricingEvidence ? {scope:e.pricingEvidence.scope} : undefined,
  repositoryHealth:e.repositoryHealth ? {status:e.repositoryHealth.status,archived:e.repositoryHealth.archived} : undefined,
  linkHealth:e.linkHealth ? {status:e.linkHealth.status} : undefined,
  curatedSource:e.curatedSource ? {section:e.curatedSource.section} : undefined
  });
}
// Publish topic shards rather than a second full copy of the search catalog.
await write('data/search-preview.json',JSON.stringify(staticSearch.slice(0,48)));
for (const domain of Object.keys(DOMAINS))
  await write('data/search/' + domain + '.json.gz',gzipSync(JSON.stringify(staticSearch.filter(e => e.domain === domain))));
await write('badges/listed.svg',badgeSvg());
// Keep historical per-resource badge URLs while reducing repeated SVG bytes.
const compactListedBadge = '<svg xmlns="http://www.w3.org/2000/svg" width="171" height="26" role="img" aria-label="Listed on IndexSutra"><rect width="171" height="26" rx="6" fill="#25204a"/><text x="9" y="17" fill="white" font-family="Arial" font-size="11">Listed on IndexSutra</text></svg>';
await write('data/contributors.json', json(contributors));
await write('data/contributor-resources.json',json(packed.contributions));
await write('api/v1/contributors.json', json(contributors.map(c => ({ ...c,
  contributions:packed.contributions.filter(e => e.contributor.toLowerCase() === c.handle.toLowerCase()).length }))));
const browse = Object.keys(DOMAINS).map(domain => {
  const {count=0,tags=new Map()}=packed.browseCounts.get(domain) || {};
  return { domain, label: DOMAINS[domain], count,
    sections: [...tags].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).map(([tag,count]) => ({tag,count})) };
});
await write('data/browse.json', json(browse));
const languageCounts=packed.languageCounts;
const sourceCounts=new Map(Object.entries(packed.coverage.total.bySource));
await write('data/taxonomy.json', json({ sources:[...sourceCounts].sort((a,b) => b[1]-a[1]).map(([source,count]) => ({source,label:SOURCES[source],count})),
  languages:[...languageCounts].sort((a,b) => b[1]-a[1]).map(([language,count]) => ({language,count})),
  types: TYPES.map(type => ({ type, label: LABELS[type] })),
  domains: Object.entries(DOMAINS).map(([domain, label]) => ({ domain, label, count: packed.coverage.domains[domain].resources })) }));
await write('api/v1/resources.json', JSON.stringify({ version: 1, count: legacyEntries.length, resources: legacyEntries }));
await write('api/v1/coverage.json',json(packed.coverage));
const quality=packed.quality;
await write('api/v1/quality.json',json(quality));
await write('quality/index.html',qualityPage(quality));
await write('api/v1/types.json', json(TYPES.map(type => ({ type, label: LABELS[type], count: legacyEntries.filter(e => e.type === type).length }))));
for (const domain of Object.keys(DOMAINS)) {
  const resources = legacyEntries.filter(e => domainOf(e) === domain);
  await write('api/v1/domains/' + domain + '.json', JSON.stringify({ count: resources.length, resources }));
}
for (const type of TYPES) {
  const resources = legacyEntries.filter(e => e.type === type);
  await write('api/v1/types/' + type + '.json', JSON.stringify({ count: resources.length, resources }));
}
const buckets = new Map();
for (const entry of virtualEntries) {
  const bucket = resourceBucket(entry.id);
  if (!buckets.has(bucket)) buckets.set(bucket,[]);
  buckets.get(bucket).push(entry);
}
const shards = [];
for (const [bucket, resources] of [...buckets].sort(([a],[b]) => a.localeCompare(b))) {
  const path = 'shards/' + bucket + '.json.gz';
  await write('api/v2/' + path,gzipSync(JSON.stringify(resources)));
  shards.push({bucket,count:resources.length,path});
}
await write('api/v2/manifest.json',json({version:2,total:legacyEntries.length+virtualEntries.length,
  base:{count:legacyEntries.length,path:'../v1/resources.json'},
  delta:{count:virtualEntries.length,hash:'fnv1a32-high-byte',shards}}));
await write('api/v3/manifest.json',json({version:3,total:packed.total,
  base:'../v2/manifest.json',packUrlsRelativeTo:'site-root',overlays:'data/pack-overlays.json.gz',packs}));
let base = process.env.INDEXSUTRA_SITE_URL || '';
if (base) {
  const url = new URL(base);
  if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password) throw Error('Invalid site URL');
  base = url.href.replace(/\/*$/, '/');
}
const groups = Object.fromEntries(Object.keys(DOMAINS).map(d => [d,[]]));
for (const entry of entries) if (!entry.pack) groups[domainOf(entry)].push(entry);
const related = new Map();
for (const members of Object.values(groups)) members.forEach((e,i) =>
  related.set(e.id,Array.from({length:Math.min(5,members.length-1)},(_,n) => members[(i+n+1)%members.length])));
// Shared themes alone do not establish a relationship between individual records.
for (const entry of entries) if (entry.euDataSource || entry.federalRegisterSource ||
    entry.worldBankSource || entry.censusSource || entry.crossrefSource || entry.dataciteSource || entry.metSource || entry.foodDataSource || entry.glottologSource || entry.worldBankProjectSource || entry.geoNamesSource)
  related.set(entry.id,[]);
// Gutenberg records link to other works by the same credited author and language.
// Unattributed works have no inferred related titles.
const authorGroups = new Map();
for (const entry of entries) if (entry.gutenbergSource) {
  const {authors,language} = entry.gutenbergSource;
  related.set(entry.id,[]);
  if (!authors || /^(anonymous|various|unknown)(,|$)/i.test(authors)) continue;
  const key = authors.toLowerCase() + '|' + language.toLowerCase();
  if (!authorGroups.has(key)) authorGroups.set(key,[]);
  authorGroups.get(key).push(entry);
}
for (const members of authorGroups.values()) members.forEach((entry,i) =>
  related.set(entry.id,Array.from({length:Math.min(5,members.length-1)},(_,n) => members[(i+n+1)%members.length])));
for (const [id, members] of related) related.set(id,members.filter(e => !isVirtualResource(e)));
const paths = ['', 'topics/index.html'];
for (let i=0; i<legacyEntries.length; i+=80) {
  await Promise.all(legacyEntries.slice(i,i+80).flatMap(entry => {
    paths.push('resources/'+entry.id+'.html');
    return [
      write('api/v1/resources/' + entry.id + '.json', JSON.stringify(entry)),
      // Preserve old per-resource badge URLs. New bulk catalog records use the shared badge.
      ...(entry.gutenbergSource || entry.worldBankProjectSource || entry.geoNamesSource ? [] : [write('badges/listed/' + entry.id + '.svg', compactListedBadge)]),
      write('resources/'+entry.id+'.html',resourcePage(entry,related.get(entry.id),base))
    ];
  }));
}
for (const [domain,members] of Object.entries(groups)) {
  const size = 200, pages = Math.max(1,Math.ceil(members.length/size));
  for (let page=1; page<=pages; page++) {
    const path = 'topics/'+domain+'-'+page+'.html';
    paths.push(path);
    await write(path,topicPage(domain,members.slice((page-1)*size,page*size),page,pages,base));
  }
}
await write('topics/index.html',topicsIndex(Object.fromEntries(Object.keys(groups).map(k => [k,entries.filter(e => domainOf(e) === k).length])),base));
if (base) {
  if (paths.length <= 45000) await write('sitemap.xml',sitemap(paths,base));
  else {
    const maps = [];
    for (let i=0; i<paths.length; i+=45000) {
      const name = 'sitemap-'+maps.length+'.xml';
      maps.push(name);
      await write(name,sitemap(paths.slice(i,i+45000),base));
    }
    await write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
      maps.map(m => '<sitemap><loc>'+html(base+m)+'</loc></sitemap>').join('')+'</sitemapindex>');
  }
  await write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+base+'sitemap.xml\n');
}
for (const handle of new Set([...entries.map(e => e.contributor), ...contributors.map(c => c.handle)].filter(h => typeof h === 'string' && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(h)))) {
  await write('badges/contributor/' + handle.toLowerCase() + '.svg', badgeSvg('IndexSutra Contributor'));
}
const config = { repository: process.env.INDEXSUTRA_REPOSITORY || process.env.GITHUB_REPOSITORY || '' };
await write('data/config.json', json(config));
const report = {...buildStats.report(),resources:packed.total};
console.log('Build size by group: '+JSON.stringify(report.groups));
const maxBytes = Number(process.env.INDEXSUTRA_MAX_SITE_BYTES || 0);
if (maxBytes && report.bytes >= maxBytes) throw Error('Site exceeds byte budget: ' + report.bytes + ' >= ' + maxBytes);
// The report excludes its own small file.
await writeFile(join(dist,'build-stats.json'),json(report));
console.log('Site size: ' + report.bytes + ' bytes in ' + report.files + ' files.');
console.log('Built ' + packed.total + ' resources into dist/.');
