import {createHash} from 'node:crypto';
export function funderRecord(x){
 const id=String(x?.id || ''),name=String(x?.name || '').trim();
 if(!/^\d{6,12}$/.test(id) || !name || x.uri!=='https://doi.org/10.13039/'+id || x['replaced-by']?.length)return null;
 const hash=createHash('sha256').update(id).digest('hex').slice(0,1),pack='funder-science-'+hash;
 return {id:pack+'-'+id,pack,name:name.slice(0,500),type:'reference',domain:'science',virtual:true,
  summary:('Research funder · '+String(x.location || 'Location unknown')).slice(0,240),
  url:x.uri,source:'https://api.crossref.org/funders/'+id,tags:['research','funding','crossref'],
  aliases:(x['alt-names'] || []).filter(n=>typeof n==='string').slice(0,10),pricing:'unknown',
  funderSource:{id,location:String(x.location || '').slice(0,120),license:'CC0-1.0'}};
}

