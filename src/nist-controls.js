export const NIST_CATALOG_PATH='nist.gov/SP800-53/rev5/json/NIST_SP-800-53_rev5_catalog.json';
export function nistControls(catalog,revision) {
 if(!/^[a-f0-9]{40}$/.test(revision) || !/^5\.\d+\.\d+$/.test(catalog?.metadata?.version || '') ||
    !Array.isArray(catalog.groups))throw Error('Invalid NIST catalog');
 const version=catalog.metadata.version, rows=[], ids=new Set();
 function visit(control,group) {
  const id=String(control?.id || ''),title=String(control?.title || '').trim();
  if(!/^[a-z]{2}-[1-9][0-9]*(?:\.[0-9]+)?$/.test(id) || !title || ids.has(id))return;
  ids.add(id);
  const label=id.toUpperCase(),status=control.props?.find(p=>p.name==='status')?.value || 'active';
  // The explorer uses a fragment for navigation. The query also preserves a
  // distinct canonical listing URL when fragments are removed by deduplication.
  const url='https://csrc.nist.gov/Projects/risk-management/sp800-53-controls/release-search?control='+
    encodeURIComponent(label)+'#/control?version='+version+'&number='+encodeURIComponent(label);
  rows.push({id:'nist-800-53-'+id.replace('.','-'),pack:'nist-800-53-controls',name:(label+' · '+title).slice(0,500),
   type:'reference',domain:'security',virtual:true,summary:('NIST SP 800-53 Rev. 5 · '+group.title+' · '+status).slice(0,240),
   url,source:'https://github.com/usnistgov/oscal-content/blob/'+revision+'/'+NIST_CATALOG_PATH,
   tags:['nist','security-controls','privacy','oscal'],pricing:'unknown',
   nistControlSource:{id:label,group:group.id,family:group.title,version,revision,status,license:'CC0'}});
  for(const child of control.controls || [])visit(child,group);
 }
 for(const group of catalog.groups)for(const control of group.controls || [])visit(control,group);
 return rows.sort((a,b)=>a.id.localeCompare(b.id));
}
