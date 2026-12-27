import { openAlexDomain } from './openalex.js';

export function validIssn(value) {
  if (!/^\d{4}-\d{3}[\dX]$/.test(value || '')) return false;
  const digits=value.replace('-','');
  const sum=[...digits.slice(0,7)].reduce((n,c,i)=>n+Number(c)*(8-i),0);
  const check=(11-sum%11)%11;
  return digits[7]===(check===10?'X':String(check));
}
export function indexedJournal(item,previousDomain) {
  const id=String(item?.id || '').match(/^https:\/\/openalex\.org\/(S\d+)$/)?.[1];
  const name=String(item?.display_name || '').replace(/\s+/g,' ').trim();
  const issn=String(item?.issn_l || '').toUpperCase();
  const topic=(Array.isArray(item?.topics) ? item.topics : [])
    .filter(t=>t?.field?.display_name && t?.subfield?.display_name)
    .sort((a,b)=>(b.count || 0)-(a.count || 0))[0];
  if (!id || !name || item.type!=='journal' || item.is_in_doaj!==false ||
      !Number.isSafeInteger(item.works_count) || item.works_count<=100 || !validIssn(issn) || !topic) return null;
  const domain=previousDomain || openAlexDomain(topic.display_name || '',topic.field.display_name,topic.subfield.display_name);
  if (!domain) return null;
  const url='https://openalex.org/'+id;
  return {id:'oajournal-'+domain+'-'+id.toLowerCase(),name:name.slice(0,500),type:'reference',domain,
    virtual:true,pack:'oajournal-'+domain,summary:('OpenAlex journal · '+topic.subfield.display_name).slice(0,240),
    url,source:'https://api.openalex.org/sources/'+id,tags:[domain,'journal','research'],pricing:'unknown',reviewedAt:null,
    openAlexIndexJournalSource:{id,issn,topic:topic.id,subfield:topic.subfield.display_name,
      worksCount:item.works_count,openAccess:item.is_oa===true,updated:String(item.updated_date || '').slice(0,10)}};
}
