const themes={
  'towns-and-cities':'geography',mapping:'geography',environment:'environment',
  government:'government',society:'lifestyle',health:'health','government-spending':'finance',
  education:'education','business-and-economy':'business',transport:'transport',
  'crime-and-justice':'law','digital-services-performance':'data','government-reference-data':'government'
};
const titleRules=[
  [/\b(agriculture|farming|forestry|crops)\b/i,'agriculture'],[/\b(food|nutrition)\b/i,'food'],
  [/\b(energy|electricity|renewable power)\b/i,'energy'],[/\b(geology|geological)\b/i,'geology'],
  [/\b(museums|art collection|music)\b/i,'arts'],[/\b(history|historic|heritage)\b/i,'history'],
  [/\b(sports|athletics)\b/i,'sports'],[/\b(tourism|tourist)\b/i,'travel']
];
export function ukDataset(row) {
  const id=String(row?.id || '').toLowerCase(), slug=String(row?.name || '');
  const title=String(row?.title || '').replace(/\s+/g,' ').trim();
  const license=String(row?.license_id || '');
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id) ||
      !/^[a-z0-9][a-z0-9_-]*$/.test(slug) || !title || !['uk-ogl','OGL-UK-3.0'].includes(license) ||
      row.type !== 'dataset' || row.state !== 'active' || row.private) return null;
  const licenceUrl=String(row.license_url || '');
  const version3=/^https:\/\/www\.nationalarchives\.gov\.uk\/doc\/open-government-licence\/version\/3\/?$/.test(licenceUrl);
  const generic=licenceUrl === 'http://reference.data.gov.uk/id/open-government-licence';
  if (license === 'uk-ogl' && !version3 && !generic) return null;
  const theme=String(row['theme-primary'] || '');
  const domain=titleRules.find(([pattern]) => pattern.test(title))?.[1] || themes[theme] || 'general';
  const publisher=String(row.organization?.title || 'UK public sector').trim().slice(0,200);
  const url='https://www.data.gov.uk/dataset/'+id+'/'+slug;
  return {id:'ukdata-'+domain+'-dataset-'+id,name:title.slice(0,500),type:'dataset',domain,
    virtual:true,pack:'ukdata-'+domain,summary:('UK Government Data Catalogue · '+publisher).slice(0,240),
    url,source:url,tags:[...new Set([domain,'uk','open-data'])],pricing:'unknown',reviewedAt:null,
    ukDataSource:{id,publisher,theme,license:license==='OGL-UK-3.0' || version3 ? 'OGL-UK-3.0' : 'OGL-UK',
      modified:String(row.metadata_modified || '').slice(0,10)}};
}
