const sector={'11':'agriculture','21':'geology','22':'infrastructure','23':'engineering',
 '31':'business','32':'business','33':'business','42':'business','44':'business','45':'business',
 '48':'transport','49':'transport','51':'media','52':'finance','53':'finance','54':'science',
 '55':'business','56':'business','61':'education','62':'health','71':'arts','72':'food',
 '81':'lifestyle','92':'government'};
export function naicsParent(code) {
 if(typeof code!=='string' || !/^\d{3,6}$/.test(code))return null;
 const parent=code.slice(0,-1);
 if(parent.length!==2)return parent;
 if(['31','32','33'].includes(parent))return '31-33';
 if(['44','45'].includes(parent))return '44-45';
 if(['48','49'].includes(parent))return '48-49';
 return parent;
}
export function naicsResourceId(code) {
 const domain=sector[code?.slice(0,2)];
 return domain ? 'naics-'+domain+'-2022-'+code : null;
}
export function naicsRecord(code,title){
 const domain=sector[code?.slice(0,2)];
 if(!/^(?:\d{2,6}|31-33|44-45|48-49)$/.test(code) || !domain || typeof title!=='string' || !title.trim() ||
   /\b(weapons?|firearms?|ammunition|explosives?|missiles?|rifles?|guns?)\b/i.test(title))return null;
 return {id:'naics-'+domain+'-2022-'+code,pack:'naics-'+domain,name:title.trim(),type:'reference',domain,virtual:true,
  summary:'2022 NAICS industry classification · '+code,
  url:'https://www.census.gov/naics/?details='+code+'&year=2022',
  source:'https://www.census.gov/naics/2022NAICS/2022_NAICS_Structure.xlsx',
  tags:[domain,'naics','industry'],pricing:'unknown',naicsSource:{code,year:2022,
   level:code.includes('-')?2:code.length}};
}
