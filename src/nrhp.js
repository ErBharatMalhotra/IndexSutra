import {createHash} from 'node:crypto';
export const NRHP_PAGE='https://www.nps.gov/subjects/nationalregister/data-downloads.htm';
export function nrhpRecord(r) {
  const ref=String(r?.A || '').trim(), name=String(r?.C || '').trim();
  const state=String(r?.D || '').trim(), category=String(r?.M || '').trim();
  const significance=String(r?.L || '').trim();
  if (!/^[a-z0-9]{6,16}$/i.test(ref) || !name || !state || r.H!=='Listed' ||
      r.J!=='0' || /archaeolog|archeolog|prehistor/i.test(significance+' '+name)) return null;
  const key=ref.toLowerCase(), bucket=createHash('sha256').update(key).digest('hex')[0];
  const pack='nrhp-'+bucket;
  const external=String(r.N || '');
  const url=/^https:\/\/catalog\.archives\.gov\/id\/[0-9]+$/.test(external)
    ? external : 'https://catalog.archives.gov/search?q='+encodeURIComponent(ref);
  return {id:'nrhp-property-'+key,pack,name:name.slice(0,200),type:'reference',domain:'history',virtual:true,
    summary:('National Register · '+state+(r.E?' · '+r.E:'')+(category?' · '+category:'')).slice(0,240),
    url,source:NRHP_PAGE,tags:['history','historic-places','national-register'],pricing:'unknown',
    nrhpSource:{reference:ref,state,county:r.E || null,category:category || null,
      listedDate:/^\d{4,6}$/.test(r.T || '') && Number(r.T)>0 && Number(r.T)<100000
        ? new Date(Date.UTC(1899,11,30)+Number(r.T)*86400000).toISOString().slice(0,10) : null}};
}
