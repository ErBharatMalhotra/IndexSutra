import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { githubRepository, evidenceRank } from './quality.js';
import { bookLanguages } from './gutenberg.js';
import { sourceKind } from './provenance.js';
import { rankResults } from '../public/search-ranking.js';
import { searchableText } from '../public/pack-filter.js';
import { normalizeSearch } from '../public/search-normalize.js';
import { matchesPricing } from '../public/pricing-filter.js';
import { enrichKev } from './cisa-kev.js';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const TYPES = ['tool', 'agent', 'mcp', 'skill', 'api', 'model', 'dataset', 'framework', 'plugin', 'prompt', 'workflow', 'project', 'list', 'website', 'course', 'book', 'paper', 'reference', 'community', 'software', 'service'];
export const LABELS = {
  tool: 'AI Tools', agent: 'Agents', mcp: 'MCP Servers', skill: 'Skills',
  api: 'APIs', model: 'Models', dataset: 'Datasets', framework: 'Frameworks',
  plugin: 'Plugins', prompt: 'Prompts', workflow: 'Workflows', project: 'Projects', list: 'Curated Lists', website: 'Websites', course: 'Courses', book: 'Books', paper:'Research Papers', reference: 'References', community: 'Communities', software: 'Software', service: 'Services'
};
export const DOMAINS = {
  ai: 'AI & ML', development: 'Development', security: 'Security & Privacy',
  education: 'Education', design: 'Design', media: 'Media & Entertainment',
  gaming: 'Gaming', reading: 'Books & Reading', productivity: 'Productivity',
  data: 'Data & Databases', science: 'Science & Research', business: 'Business',
  infrastructure: 'Cloud & Infrastructure', mobile: 'Mobile & Hardware',
  lifestyle: 'Lifestyle', general: 'General', health:'Health & Medicine', finance:'Finance',
  law:'Law & Legal', environment:'Environment & Climate', travel:'Travel & Tourism',
  food:'Food & Cooking', sports:'Sports', arts:'Arts & Culture', history:'History',
  agriculture:'Agriculture', government:'Government & Civic', languages:'Languages',
  engineering:'Engineering', energy:'Energy', transport:'Transport', geography:'Geography & Places',
  astronomy:'Astronomy & Space', biology:'Biology & Biodiversity', geology:'Geology & Earth Science'
};
export const domainOf = resource => resource.domain || 'ai';
export function canonicalUrl(value) {
  const url = new URL(value);
  url.hash = '';
  if (url.hostname.toLowerCase() === 'github.com') {
    url.pathname = url.pathname.replace(/\.git\/?$/i, '').toLowerCase();
    url.search = '';
  }
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.href;
}
export function validateResource(r) {
  const errors = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['Resource must be an object'];
  if (typeof r.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)) errors.push('Invalid id');
  if (!TYPES.includes(r.type)) errors.push('Invalid type');
  if (r.domain != null && !Object.hasOwn(DOMAINS, r.domain)) errors.push('Invalid domain');
  if (r.via != null) {
    try { const u = new URL(r.via); if (u.protocol !== 'https:' || u.username || u.password) throw Error(); }
    catch { errors.push('Invalid HTTPS via'); }
  }
  for (const key of ['name', 'summary']) {
    if (typeof r[key] !== 'string' || !r[key].trim()) errors.push('Missing ' + key);
  }
  for (const key of ['url', 'source']) {
    try {
      const u = new URL(r[key]); if (typeof r[key] !== 'string' || u.protocol !== 'https:' || u.username || u.password) throw Error();
    } catch { errors.push('Invalid HTTPS ' + key); }
  }
  if (!Array.isArray(r.tags) || !r.tags.length || !r.tags.every(t => typeof t === 'string' && /^[a-z0-9-]+$/.test(t))) errors.push('Invalid tags');
  if (r.access != null && (typeof r.access !== 'object' || Array.isArray(r.access) ||
      typeof r.access.auth !== 'string' || typeof r.access.cors !== 'string')) errors.push('Invalid access metadata');
  if (r.pricing != null && !['free', 'freemium', 'paid', 'unknown'].includes(r.pricing)) errors.push('Invalid pricing');
  if (r.contributor != null && (typeof r.contributor !== 'string' || !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(r.contributor))) errors.push('Invalid contributor');
  if (r.reviewedAt != null && (typeof r.reviewedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedAt) || Number.isNaN(Date.parse(r.reviewedAt)))) errors.push('Invalid reviewedAt');
  return errors;
}
export async function loadCatalog({excludeIndexes = [], includeUnavailable = false, select = () => true} = {}) {
  const dir = join(root, 'data', 'resources');
  const files = (await readdir(dir)).filter(f => f.endsWith('.json')).sort();
  const entries = [];
  for (const file of files) {
    const value = JSON.parse(await readFile(join(dir, file), 'utf8'));
    const errors = validateResource(value);
    if (file !== value.id + '.json') errors.push('Filename must match id');
    if (errors.length) throw Error(file + ': ' + errors.join(', '));
    if (select(value)) entries.push(value);
  }
  const indexDir = join(root, 'data', 'indexes');
  let indexes = [];
  try { indexes = (await readdir(indexDir)).filter(f => (f.endsWith('.json') || f.endsWith('.json.gz')) && !excludeIndexes.includes(f)).sort(); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const file of indexes) {
    const bytes = await readFile(join(indexDir, file));
    const index = JSON.parse((file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8'));
    if (!Array.isArray(index)) throw Error(file + ': imported index must be an array');
    for (const entry of index) {
      const errors = validateResource(entry);
      if (errors.length) throw Error(entry.id + ': ' + errors.join(', '));
      if (select(entry)) entries.push(entry);
    }
  }
  const enrich=await catalogEnricher({includeUnavailable});
  const ids=new Set(), urls=new Set(), result=[];
  for (const entry of entries) {
    const url=canonicalUrl(entry.url);
    if (ids.has(entry.id) || urls.has(url)) throw Error('Duplicate id or URL: '+entry.id);
    ids.add(entry.id); urls.add(url);
    const enriched=enrich(entry);
    if (enriched) result.push(enriched);
  }
  return result.sort((a,b)=>evidenceRank(b)-evidenceRank(a) || a.name.localeCompare(b.name));
}
// Shared by the full catalog and the streaming build.
export async function catalogEnricher({includeUnavailable=false}={}) {
  async function load(name) {
    try { return JSON.parse(await readFile(join(root,'data',name),'utf8')); }
    catch (error) { if (error.code==='ENOENT') return {}; throw error; }
  }
  const [access,licenses,reviews,quality,linkChecks,missingChecks,rorLinks,kev]=await Promise.all(
    ['list-access.json','repository-licenses.json','pricing-reviews.json','github-quality.json',
      'public-link-checks.json','confirmed-missing.json','ror-wikidata-links.json','cisa-kev.json'].map(load));
  return entry => {
    enrichKev(entry,kev);
    const check=access[entry.id];
    if (entry.type==='list' && (!entry.pricing || entry.pricing==='unknown') &&
        check?.url===entry.url && check.status===200 && /^\d{4}-\d{2}-\d{2}$/.test(check.checkedAt)) {
      entry.pricing='free'; entry.pricingEvidence={url:check.url,checkedAt:check.checkedAt,scope:'list-access'};
    }
    const license=licenses[entry.id];
    if (license?.url===entry.url && typeof license.license==='string' && /^\d{4}-\d{2}-\d{2}$/.test(license.checkedAt))
      entry.repositoryLicense={url:license.source,license:license.license,checkedAt:license.checkedAt};
    const review=reviews[entry.id];
    if (review?.url===entry.url && ['free','freemium','paid'].includes(review.pricing) &&
        /^\d{4}-\d{2}-\d{2}$/.test(review.checkedAt) && typeof review.note==='string') {
      let source; try { source=new URL(review.source); } catch {}
      if (source?.protocol==='https:' && !source.username && !source.password) {
        entry.pricing=review.pricing;
        entry.pricingEvidence={scope:'product',url:source.href,checkedAt:review.checkedAt,note:review.note};
      }
    }
    if (entry.wikidataSource && rorLinks[entry.wikidataSource.item]) entry.relatedRor=rorLinks[entry.wikidataSource.item];
    const link=linkChecks[entry.id], missing=missingChecks[entry.id];
    if (link?.url===entry.url) entry.linkHealth={status:link.status,checkedAt:link.checkedAt,scope:'head'};
    if (!includeUnavailable && isConfirmedMissing(entry,link,missing)) return null;
    const repo=githubRepository(entry.url), health=repo && quality[repo];
    if (health) entry.repositoryHealth={...health,scope:'repository'};
    return includeUnavailable || health?.status!=='unavailable' ? entry : null;
  };
}
export function isConfirmedMissing(entry,link,missing) {
  return Boolean(link?.url===entry.url && [404,410].includes(link.status) &&
    missing?.url===entry.url && [404,410].includes(missing.status));
}
// Stream complete records for API clients without retaining the bulk catalog.
export async function* iterateCatalog({includeUnavailable=false,excludeIndexes=[]}={}) {
  const enrich=await catalogEnricher({includeUnavailable});
  const dir=join(root,'data','resources');
  for (const file of (await readdir(dir)).filter(f=>f.endsWith('.json')).sort()) {
    const entry=JSON.parse(await readFile(join(dir,file),'utf8'));
    const result=enrich(entry);
    if (result) yield result;
  }
  const indexes=join(root,'data','indexes');
  for (const file of (await readdir(indexes)).filter(f=>(f.endsWith('.json') || f.endsWith('.json.gz')) && !excludeIndexes.includes(f)).sort()) {
    const bytes=await readFile(join(indexes,file));
    const rows=JSON.parse((file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8'));
    for (const entry of rows) {
      const result=enrich(entry);
      if (result) yield result;
    }
  }
}
export async function catalogUrlSet(options={}, select=()=>true) {
  const urls=new Set();
  for await (const entry of iterateCatalog(options)) if (select(entry)) urls.add(canonicalUrl(entry.url));
  return urls;
}
export async function searchCatalogStream(params={}, limit=30, offset=0) {
  const size=limit+offset;
  let best=[], batch=[], total=0;
  function consume() {
    const matches=searchCatalog(batch,params);
    total+=matches.length;
    best=rankResults([...best,...matches].sort((a,b)=>evidenceRank(b)-evidenceRank(a) || a.name.localeCompare(b.name)),params.q).slice(0,size);
    batch=[];
  }
  for await (const entry of iterateCatalog()) {
    batch.push(entry);
    if (batch.length>=2048) consume();
  }
  if (batch.length) consume();
  return {total,resources:best.slice(offset,offset+limit)};
}
export async function findCatalogResource(id) {
  for await (const entry of iterateCatalog()) if (entry.id===id) return entry;
  return null;
}
export function searchCatalog(entries, params = {}) {
  const words = normalizeSearch(params.q).trim().split(/\s+/).filter(Boolean);
  const filtered = entries.filter(e => {
    const haystack = searchableText(e);
    return (!params.type || e.type === params.type) &&
      (!params.domain || domainOf(e) === params.domain) &&
      (!params.language || bookLanguages(e.gutenbergSource?.language).includes(params.language)) &&
      (!params.source || sourceKind(e) === params.source) &&
      (!params.tag || e.tags.includes(String(params.tag).toLowerCase())) &&
      matchesPricing(e, params.pricing) &&
      (!params.quality || (params.quality === 'reachable-link' && e.linkHealth?.status >= 200 && e.linkHealth.status < 300) ||
        (params.quality === 'public-repo' && e.repositoryHealth?.status === 'public') ||
        (params.quality === 'active-repo' && e.repositoryHealth?.status === 'public' && !e.repositoryHealth.archived)) &&
      words.every(w => haystack.includes(w));
  });
  return rankResults(filtered,params.q);
}
export function badgeSvg(label = 'Listed on IndexSutra') {
  const safe = String(label).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const width = Math.max(142, safe.length * 7 + 38);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="26" role="img" aria-label="' + safe + '"><rect width="' + width + '" height="26" rx="6" fill="#25204a"/><path d="M13 5 21 10 21 17 13 22 5 17 5 10Z" fill="#9c8cff"/><path d="m9 12 4 2 4-2m-4 2v5" fill="none" stroke="#25204a" stroke-width="1.4"/><text x="28" y="17.5" fill="#fff" font-family="Verdana,Arial,sans-serif" font-size="11">' + safe + '</text></svg>';
}
import { gunzipSync } from 'node:zlib';
