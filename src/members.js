export function memberRecord(x){
 const id=String(x?.id || ''),name=String(x?.['primary-name'] || '').trim();
 if(!/^\d{1,10}$/.test(id)||!name)return null;
 const pack='member-business-'+(Number(id)%16).toString(16),url='https://api.crossref.org/members/'+id;
 return {id:pack+'-'+id,pack,name:name.slice(0,500),type:'reference',domain:'business',virtual:true,
 summary:('Crossref member · '+String(x.location || 'Location unknown')).slice(0,240),
 url,source:url,tags:['crossref','publisher','membership'],pricing:'unknown',
 memberSource:{id,location:String(x.location || '').slice(0,120),doiCount:Number(x.counts?.['total-dois']) || 0}};
}
