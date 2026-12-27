import { resourceIdentifiers } from './resource-identifiers.js';
export function packSearchRow(entry, pack, index) {
  const languages=[...new Set(String(entry.gutenbergSource?.language || '').toLowerCase()
    .split(/[;,]/).map(s=>s.trim()).filter(s=>/^[a-z]{2,3}$/.test(s)))];
  return {order:pack.orderBase+index,virtual:true,id:entry.id,name:entry.name,summary:entry.summary,
    url:entry.url,type:entry.type,domain:entry.domain || 'ai',tags:entry.tags,aliases:entry.aliases,
    sourceKind:pack.source,identifiers:resourceIdentifiers(entry),
    curatedSource:entry.curatedSource ? {section:entry.curatedSource.section} : undefined,pricing:entry.pricing,
    reviewedAt:entry.reviewedAt,contributor:entry.contributor,languages,
    pricingEvidence:entry.pricingEvidence ? {scope:entry.pricingEvidence.scope} : undefined,
    repositoryHealth:entry.repositoryHealth ? {status:entry.repositoryHealth.status,archived:entry.repositoryHealth.archived} : undefined,
    linkHealth:entry.linkHealth ? {status:entry.linkHealth.status} : undefined};
}

// A whole pack can be counted without downloading it only when every row matches.
export function wholePackMatches(pack,filters={}) {
  const f=filters,facets=pack.facets;
  if (!facets || String(f.q || '').trim() || f.quality || f.language || f.pricing) return false;
  if (f.domain && f.domain!==pack.domain || f.source && f.source!==pack.source) return false;
  if (f.type && (facets.types.length!==1 || facets.types[0]!==f.type)) return false;
  if (f.tag && !pack.commonTags?.includes(f.tag)) return false;
  return true;
}
