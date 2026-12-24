import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const TYPES = ['tool', 'agent', 'mcp', 'skill', 'api', 'model', 'dataset', 'framework', 'plugin', 'prompt', 'workflow', 'project', 'list', 'website', 'course', 'book', 'reference', 'community', 'software', 'service'];
export const LABELS = {
  tool: 'AI Tools', agent: 'Agents', mcp: 'MCP Servers', skill: 'Skills',
  api: 'APIs', model: 'Models', dataset: 'Datasets', framework: 'Frameworks',
  plugin: 'Plugins', prompt: 'Prompts', workflow: 'Workflows', project: 'GitHub Projects', list: 'Curated Lists', website: 'Websites', course: 'Courses', book: 'Books', reference: 'References', community: 'Communities', software: 'Software', service: 'Services'
};
export const DOMAINS = {
  ai: 'AI & ML', development: 'Development', security: 'Security & Privacy',
  education: 'Education', design: 'Design', media: 'Media & Entertainment',
  gaming: 'Gaming', reading: 'Books & Reading', productivity: 'Productivity',
  data: 'Data & Databases', science: 'Science & Research', business: 'Business',
  infrastructure: 'Cloud & Infrastructure', mobile: 'Mobile & Hardware',
  lifestyle: 'Lifestyle', general: 'General'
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
export async function loadCatalog() {
  const dir = join(root, 'data', 'resources');
  const files = (await readdir(dir)).filter(f => f.endsWith('.json')).sort();
  const entries = [];
  for (const file of files) {
    const value = JSON.parse(await readFile(join(dir, file), 'utf8'));
    const errors = validateResource(value);
    if (file !== value.id + '.json') errors.push('Filename must match id');
    if (errors.length) throw Error(file + ': ' + errors.join(', '));
    entries.push(value);
  }
  const indexDir = join(root, 'data', 'indexes');
  let indexes = [];
  try { indexes = (await readdir(indexDir)).filter(f => f.endsWith('.json')).sort(); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const file of indexes) {
    const index = JSON.parse(await readFile(join(indexDir, file), 'utf8'));
    if (!Array.isArray(index)) throw Error(file + ': imported index must be an array');
    for (const entry of index) {
      const errors = validateResource(entry);
      if (errors.length) throw Error(entry.id + ': ' + errors.join(', '));
      entries.push(entry);
    }
  }
  // Public list access is checked separately from the prices of linked products.
  let evidence = {};
  try { evidence = JSON.parse(await readFile(join(root, 'data', 'list-access.json'), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const entry of entries) {
    const check = evidence[entry.id];
    if (entry.type === 'list' && (!entry.pricing || entry.pricing === 'unknown') &&
        check?.url === entry.url && check.status === 200 && /^\d{4}-\d{2}-\d{2}$/.test(check.checkedAt)) {
      entry.pricing = 'free';
      entry.pricingEvidence = { url: check.url, checkedAt: check.checkedAt, scope: 'list-access' };
    }
  }
  let licenses = {};
  try { licenses = JSON.parse(await readFile(join(root, 'data', 'repository-licenses.json'), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const entry of entries) {
    const license = licenses[entry.id];
    if ((!entry.pricing || entry.pricing === 'unknown') && license?.url === entry.url &&
        typeof license.license === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(license.checkedAt)) {
      entry.pricing = 'free';
      entry.pricingEvidence = { scope:'repository-license', url:license.source,
        license:license.license, checkedAt:license.checkedAt };
    }
  }
  let reviews = {};
  try { reviews = JSON.parse(await readFile(join(root,'data','pricing-reviews.json'),'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const entry of entries) {
    const review = reviews[entry.id];
    if (review?.url === entry.url && ['free','freemium','paid'].includes(review.pricing) &&
        /^\d{4}-\d{2}-\d{2}$/.test(review.checkedAt) && typeof review.note === 'string') {
      let source;
      try { source = new URL(review.source); } catch { continue; }
      if (source.protocol !== 'https:' || source.username || source.password) continue;
      entry.pricing = review.pricing;
      entry.pricingEvidence = { scope:'product', url:source.href, checkedAt:review.checkedAt, note:review.note };
    }
  }
  const ids = new Set(), urls = new Set();
  for (const e of entries) {
    const url = canonicalUrl(e.url);
    if (ids.has(e.id) || urls.has(url)) throw Error('Duplicate id or URL: ' + e.id);
    ids.add(e.id); urls.add(url);
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}
export function searchCatalog(entries, params = {}) {
  const words = String(params.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return entries.filter(e => {
    const haystack = [e.name, e.summary, e.type, domainOf(e), ...(e.tags || [])].join(' ').toLowerCase();
    return (!params.type || e.type === params.type) &&
      (!params.domain || domainOf(e) === params.domain) &&
      (!params.tag || e.tags.includes(String(params.tag).toLowerCase())) &&
      (!params.pricing || e.pricing === params.pricing) &&
      words.every(w => haystack.includes(w));
  });
}
export function badgeSvg(label = 'Listed on IndexSutra') {
  const safe = String(label).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const width = Math.max(142, safe.length * 7 + 38);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="26" role="img" aria-label="' + safe + '"><rect width="' + width + '" height="26" rx="6" fill="#25204a"/><path d="M13 5 21 10 21 17 13 22 5 17 5 10Z" fill="#9c8cff"/><path d="m9 12 4 2 4-2m-4 2v5" fill="none" stroke="#25204a" stroke-width="1.4"/><text x="28" y="17.5" fill="#fff" font-family="Verdana,Arial,sans-serif" font-size="11">' + safe + '</text></svg>';
}
