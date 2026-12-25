const domains = [
  ['education','education'],['healthcare','health'],['government','government'],
  ['company','business'],['archive','reading'],['facility','science'],
  ['nonprofit','general'],['funder','finance'],['other','general']
];
export function rorOrganization(row) {
  if (row?.status !== 'active') return null;
  const match=String(row.id || '').match(/^https:\/\/ror\.org\/([a-z0-9]{9})$/);
  const names=Array.isArray(row.names) ? row.names : [];
  const display=names.find(n => n.types?.includes('ror_display'))?.value?.trim();
  if (!match || !display) return null;
  const types=(Array.isArray(row.types) ? row.types : []).filter(t => typeof t === 'string');
  const domain=domains.find(([t]) => types.includes(t))?.[1] || 'general';
  const countries=[...new Set((row.locations || []).map(l => l.geonames_details?.country_name).filter(Boolean))];
  let website;
  for (const link of row.links || []) {
    if (link.type !== 'website') continue;
    try {
      const u=new URL(link.value);
      if (u.protocol === 'https:' && !u.username && !u.password) { website=u.href; break; }
    } catch {}
  }
  const aliases=[...new Set(names.filter(n => !n.types?.includes('acronym')).map(n => n.value?.trim())
    .filter(n => n && n !== display))].slice(0,12);
  return {
    id:'ror-' + domain + '-org-' + match[1],name:display.slice(0,500),type:'reference',domain,virtual:true,pack:'ror-' + domain,
    summary:('Research Organization Registry · ' + (types.join(', ') || 'organization') +
      (countries.length ? ' · ' + countries.join(', ') : '')).slice(0,240),
    url:row.id,source:row.id,tags:['ror','research-organization',domain].filter((t,i,a) => a.indexOf(t)===i),
    aliases,pricing:'unknown',reviewedAt:null,
    rorSource:{id:match[1],types,countries,...(website ? {website} : {})}
  };
}
