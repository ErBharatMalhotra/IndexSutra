import { openAlexDomain } from './openalex.js';
export function openAlexJournal(item, existingDomain) {
  const id=String(item?.id || '').match(/^https:\/\/openalex\.org\/(S\d+)$/)?.[1];
  const name=String(item?.display_name || '').replace(/\s+/g,' ').trim();
  if (!id || !name || item.type !== 'journal' || item.is_in_doaj !== true ||
      !Number.isSafeInteger(item.works_count) || item.works_count<0) return null;
  const topic=(Array.isArray(item.topics) ? item.topics : [])
    .filter(t => t?.field?.display_name && t?.subfield?.display_name)
    .sort((a,b) => (b.count || 0)-(a.count || 0))[0];
  const domain=existingDomain || (topic && openAlexDomain(topic.display_name || '',
    topic.field.display_name,topic.subfield.display_name)) || 'general';
  const issn=String(item.issn_l || '').toUpperCase();
  const url='https://openalex.org/'+id;
  return {id:'doajjournal-'+domain+'-'+id.toLowerCase(),name:name.slice(0,500),type:'reference',domain,
    virtual:true,pack:'doajjournal-'+domain,summary:('DOAJ-listed journal via OpenAlex'+
      (topic ? ' · '+topic.subfield.display_name : '')).slice(0,240),
    url,source:url,tags:[domain,'journal','research','doaj'],pricing:'unknown',reviewedAt:null,
    openAlexJournalSource:{id,issn: /^\d{4}-\d{3}[\dX]$/.test(issn) ? issn : null,
      topic:topic?.id || null,subfield:topic?.subfield?.display_name || null,
      worksCount:item.works_count,openAccess:item.is_oa === true,updated:String(item.updated_date || '').slice(0,10)}};
}
