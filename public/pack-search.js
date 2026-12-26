import { resourceIdentifiers } from './resource-identifiers.js';
export function packSearchRow(entry, pack, index) {
  return {order:pack.orderBase+index,virtual:true,id:entry.id,name:entry.name,summary:entry.summary,
    url:entry.url,type:entry.type,domain:entry.domain || 'ai',tags:entry.tags,aliases:entry.aliases,
    sourceKind:pack.source,identifiers:resourceIdentifiers(entry),
    curatedSource:entry.curatedSource ? {section:entry.curatedSource.section} : undefined,pricing:entry.pricing,
    reviewedAt:entry.reviewedAt,contributor:entry.contributor};
}
