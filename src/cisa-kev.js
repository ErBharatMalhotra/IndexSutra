export const KEV_FEED='https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
export const KEV_CATALOG='https://www.cisa.gov/known-exploited-vulnerabilities-catalog';

export function parseKevFeed(feed) {
  if (!Array.isArray(feed?.vulnerabilities) || feed.vulnerabilities.length<100 ||
      Number(feed.count)!==feed.vulnerabilities.length || typeof feed.catalogVersion!=='string')
    throw Error('Incomplete CISA KEV catalog');
  const entries={};
  for (const row of feed.vulnerabilities) {
    const id=row.cveID;
    if (!/^CVE-\d{4}-\d{4,}$/.test(id || '') || entries[id] ||
        !/^\d{4}-\d\d-\d\d$/.test(row.dateAdded || '') ||
        !/^\d{4}-\d\d-\d\d$/.test(row.dueDate || '')) throw Error('Invalid CISA KEV entry');
    entries[id]={dateAdded:row.dateAdded,dueDate:row.dueDate,
      ransomware:row.knownRansomwareCampaignUse==='Known'?'Known':'Unknown',
      vendor:String(row.vendorProject || '').slice(0,160),product:String(row.product || '').slice(0,160)};
  }
  return {catalogVersion:feed.catalogVersion,source:KEV_FEED,entries};
}

export function enrichKev(entry, catalog) {
  const evidence=entry.nvdSource && catalog.entries?.[entry.nvdSource.id];
  if (!evidence) return entry;
  entry.cisaKev={...evidence,catalogVersion:catalog.catalogVersion,source:KEV_CATALOG};
  entry.tags=[...new Set([...entry.tags,'known-exploited','cisa-kev'])];
  return entry;
}
