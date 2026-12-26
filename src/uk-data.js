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
// Apply these specific terms only when the portal supplies no recognized theme.
const fallbackRules=[
  [/\b(data protection|personal data|privacy)\b/i,'security'],
  [/\b(personal injury claims|court proceedings|legislation|statutory instruments)\b/i,'law'],
  [/\b(business rates|rateable value|corporation tax)\b/i,'finance'],
  [/\b(aquaculture|fisheries|farm census)\b/i,'agriculture'],
  [/\b(geological|geology|geophysical|bedrock|lithology)\b/i,'geology'],
  [/\b(historical|historic|archaeology|heritage)\b/i,'history'],
  [/\b(habitat|ecosystems|biodiversity|species distribution)\b/i,'biology'],
  [/\b(water quality|groundwater|pollution|contaminated land|flood risk)\b/i,'environment'],
  [/\b(boundaries|boundary|townlands|orthophotography|orthophoto|ortho|lidar|raster|coverage grid|maps|mapping|digital terrain model|digital surface model)\b/i,'geography'],
  [/\b(river water quality|water monitoring|marine protected areas|local nature reserves|waste management)\b/i,'environment'],
  [/\b(cancer|hospital|clinical|health|screening|patients|mortality)\b/i,'health'],
  [/\b(pension|taxation|income|expenditure|financial|credit|spending)\b/i,'finance'],
  [/\b(roads|railway|traffic|transport|cycling|public rights of way)\b/i,'transport'],
  [/\b(farm|farming|agriculture|livestock|crop)\b/i,'agriculture'],
  [/\b(school|schools|education|students|curriculum)\b/i,'education']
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
  const domain=themes[theme] ||
    (theme === 'defence' ? 'government' : null) ||
    fallbackRules.find(([pattern]) => pattern.test(title))?.[1] ||
    titleRules.find(([pattern]) => pattern.test(title))?.[1] || 'general';
  const publisher=String(row.organization?.title || 'UK public sector').trim().slice(0,200);
  const url='https://www.data.gov.uk/dataset/'+id+'/'+slug;
  return {id:'ukdata-'+domain+'-dataset-'+id,name:title.slice(0,500),type:'dataset',domain,
    virtual:true,pack:'ukdata-'+domain,summary:('UK Government Data Catalogue · '+publisher).slice(0,240),
    url,source:url,tags:[...new Set([domain,'uk','open-data'])],pricing:'unknown',reviewedAt:null,
    ukDataSource:{id,publisher,theme,license:license==='OGL-UK-3.0' || version3 ? 'OGL-UK-3.0' : 'OGL-UK',
      modified:String(row.metadata_modified || '').slice(0,10)}};
}
