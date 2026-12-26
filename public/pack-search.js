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
