export function censusDomain(title) {
  const rules = [
    ['agriculture',/agricultur|farm|crop|livestock/i], ['health',/health|medical|insurance|disabilit|mortality/i],
    ['education',/education|school|college|student|schooling/i], ['energy',/energy|electric|fuel|petroleum/i],
    ['environment',/environment|climate|pollution|water quality/i], ['transport',/transport|commut|vehicle|traffic/i],
    ['finance',/finance|financial|income|poverty|wealth|tax|economic|economy|trade|business|employment|labor|labour|payroll/i],
    ['housing',/housing|household|rent|residential/i]
  ];
  for (const [domain,pattern] of rules) if (pattern.test(title)) return domain === 'housing' ? 'government' : domain;
  return 'government';
}
export function censusRecord(item) {
  if (item['@type'] !== 'Dataset' || item.rights !== 'public' ||
      !/^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/?$/.test(item.license || '')) return null;
  const identifier = String(item.identifier || '').replace(/^http:/,'https:');
  if (!/^https:\/\/api\.census\.gov\/data\/id\/[A-Za-z0-9_-]+$/.test(identifier)) return null;
  const endpoint = item.distribution?.map(d => d.accessURL).find(value =>
    /^https:\/\/api\.census\.gov\/data\/[A-Za-z0-9_/-]+$/.test(value || ''));
  const title = String(item.title || '').replace(/\s+/g,' ').trim();
  if (!endpoint || !title) return null;
  return {identifier,endpoint,title,domain:censusDomain(title)};
}
