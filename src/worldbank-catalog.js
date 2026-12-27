import { createHash } from 'node:crypto';

const topics={1:'agriculture',2:'business',3:'finance',4:'education',5:'energy',6:'environment',
  7:'finance',8:'health',9:'infrastructure',10:'business',11:'finance',12:'business',13:'government',
  14:'science',15:'government',16:'engineering',17:'government',18:'government',19:'environment',
  20:'finance',21:'business'};
const sourceRules=[
  [/education|learning/i,'education'],[/health|nutrition|disease|population|gender/i,'health'],
  [/agricultur|food|rural/i,'agriculture'],[/energy|electricity/i,'energy'],
  [/climate|environment|forest|water|emissions/i,'environment'],[/transport|logistics/i,'transport'],
  [/governance|government|statistical capacity/i,'government'],[/poverty|equity/i,'finance'],
  [/debt|financial|bank|econom|trade|fiscal/i,'finance'],[/enterprise|business|private sector/i,'business'],
  [/science|technology|innovation/i,'science'],[/infrastructure|urban/i,'infrastructure']
];
export function worldBankDomain(item) {
  const text=String(item.source?.value || '');
  return item.topics?.map(t=>topics[t.id]).find(Boolean) ||
    sourceRules.find(([pattern])=>pattern.test(text))?.[1];
}
export function worldBankCatalogRecord(item, domain) {
  const code=String(item?.id || ''), sourceId=String(item?.source?.id || '');
  const name=String(item?.name || '').replace(/\s+/g,' ').trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(code) || !/^\d+$/.test(sourceId) ||
      !name || !domain || !item.source?.value) return null;
  const digest=createHash('sha256').update(sourceId+'|'+code).digest('hex').slice(0,24);
  const url='https://data.worldbank.org/indicator/'+encodeURIComponent(code)+'?source='+sourceId;
  return {id:'wbcat-'+domain+'-'+digest,name:name.slice(0,500),type:'dataset',domain,
    virtual:true,pack:'wbcat-'+domain,
    summary:(String(item.source.value)+' · '+code).slice(0,240),
    url,source:'https://api.worldbank.org/v2/indicator/'+encodeURIComponent(code)+'?source='+sourceId+'&format=json',
    tags:[domain,'world-bank','indicator'],pricing:'unknown',reviewedAt:null,
    worldBankCatalogSource:{code,sourceId,sourceName:String(item.source.value).slice(0,200),
      organization:String(item.sourceOrganization || '').slice(0,300)}};
}
