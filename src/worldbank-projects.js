const sectors = [
  [/\bAgriculture\b/i,'agriculture'], [/\bEducation\b/i,'education'],
  [/\bEnergy\b|Electric Power|Oil & Gas|\bMining\b/i,'energy'], [/\bEnvironment\b/i,'environment'],
  [/Financial Sector|Economic Policy/i,'finance'], [/\bHealth\b/i,'health'],
  [/\bIndustry\b|\bTrade\b|Private Sector Development/i,'business'],
  [/Information and Communications Technologies|Digital Development/i,'infrastructure'],
  [/Public Administration/i,'government'], [/Social Protection|Social Development|Social Sustainability and Inclusion/i,'lifestyle'],
  [/Transportation/i,'transport'], [/\bWater\b|Sanitation and Waste Management/i,'infrastructure'],
  [/Urban and Rural Development|Urban Development/i,'government']
];
export function worldBankProject(row) {
  const id=String(row.id || ''), title=String(row.project_name || '').replace(/\s+/g,' ').trim();
  if (!/^P\d{6}$/.test(id) || !title) return null;
  const sector=String(row.major_sector_name || '');
  const matches=sectors.map(([pattern,domain]) => ({index:sector.search(pattern),domain}))
    .filter(x => x.index >= 0).sort((a,b) => a.index-b.index);
  const domain=matches[0]?.domain || 'general';
  const country=String(row.countryshortname || '').trim().slice(0,120);
  const url='https://projects.worldbank.org/en/projects-operations/project-detail/' + id;
  return {id:'wb-project-' + id.toLowerCase(),type:'project',domain,name:title.slice(0,500),
    summary:('World Bank development project' + (country ? ' · ' + country : '') + (sector ? ' · ' + sector : '')).slice(0,240),
    url,source:'https://datacatalog.worldbank.org/search/dataset/0037800/world-bank-projects-operations',
    tags:[...new Set([domain,'world-bank','development-project',...matches.map(x => x.domain)])],
    pricing:'unknown',reviewedAt:null,worldBankProjectSource:{id,country,sectors:sector,
      approvalDate:String(row.boardapprovaldate || '').slice(0,10),closingDate:String(row.closingdate || '').slice(0,10)}};
}
