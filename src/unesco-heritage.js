export function heritageId(value){
  try{const u=new URL(value);return u.hostname==='whc.unesco.org' ?
    u.pathname.match(/^\/en\/list\/(\d+)\/?$/)?.[1] || '' : '';}catch{return '';}
}
export function heritageRecord(item){
  const id=String(item?.id_no || ''),name=String(item?.name_en || '').trim();
  const category=String(item?.category || ''),year=Number(item?.date_inscribed);
  if(!/^\d+$/.test(id) || !name || !['Cultural','Natural','Mixed'].includes(category) ||
    !Number.isInteger(year) || year<1978 || year>new Date().getFullYear()+1)return null;
  const domain=category==='Cultural'?'history':category==='Natural'?'environment':'geography';
  const countries=Array.isArray(item.states_names)?item.states_names.map(String).slice(0,20):[];
  const codes=Array.isArray(item.iso_codes)?item.iso_codes.map(String).slice(0,20):[];
  const point=item.geo_point_2d;
  const coordinates=Number.isFinite(point?.lat) && Number.isFinite(point?.lon) &&
    Math.abs(point.lat)<=90 && Math.abs(point.lon)<=180 ? {lat:point.lat,lon:point.lon}:null;
  return {id:'unesco-heritage-'+domain+'-'+id,name:name.slice(0,500),type:'reference',domain,virtual:true,
    pack:'unesco-heritage-'+domain,summary:('UNESCO World Heritage Site · '+category+' · '+countries.join(', ')+' · Inscribed '+year).slice(0,240),
    url:'https://whc.unesco.org/en/list/'+id+'/',source:'https://data.unesco.org/explore/dataset/whc001/?refine=id_no%3A'+id,
    tags:[domain,'unesco','heritage',category.toLowerCase()],pricing:'unknown',reviewedAt:null,
    unescoHeritageSource:{id,category,year,countries,codes,coordinates,region:String(item.region || '').slice(0,100),
      criteria:String(item.criteria_txt || '').slice(0,100),license:'CC BY-SA 4.0'}};
}
