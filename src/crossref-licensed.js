import {createHash} from 'node:crypto';
export function licensedArticle(item,domain,pattern){
  const doi=String(item?.DOI || '').toLowerCase();
  const clean=s=>String(s || '').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  const title=clean(item?.title?.[0]),journal=clean(item?.['container-title']?.[0]);
  const year=item?.published?.['date-parts']?.[0]?.[0];
  const license=(item?.license || []).find(l=>{
    const url=String(l.URL || '').replace(/^http:/,'https:');
    const start=l.start?.timestamp;
    return l['content-version']==='vor' && /^https:\/\/creativecommons\.org\/licenses\/by\/(?:4\.0|3\.0)\/?$/.test(url) &&
      (!Number.isFinite(start) || start<=Date.now());
  });
  if(item?.type!=='journal-article' || !/^10\.\d{4,9}\/\S+$/.test(doi) ||
    !title || !pattern.test(title) || !Number.isInteger(year) || year<2018 || year>new Date().getFullYear()+1 ||
    !license || /^(retraction|withdrawal|correction|erratum|corrigendum)\b/i.test(title))return null;
  const licenseUrl=license.URL.replace(/^http:/,'https:');
  const hash=createHash('sha256').update(doi).digest('hex').slice(0,20);
  return {id:'ccarticle-'+domain+'-'+hash,name:title.slice(0,500),type:'paper',domain,virtual:true,pack:'ccarticle-'+domain,
    summary:('Crossref article · '+(journal || 'Journal')+' · '+year).slice(0,240),
    url:'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'),
    source:'https://api.crossref.org/works/'+encodeURIComponent(doi),
    tags:[domain,'research','doi','cc-by'],pricing:'unknown',reviewedAt:null,
    crossrefLicenseSource:{doi,year,journal:journal.slice(0,200),licenseUrl,version:'vor'}};
}
