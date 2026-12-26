export function articArtwork(item) {
  const id=Number(item?.id), title=String(item?.title || '').replace(/\s+/g,' ').trim();
  const kind=String(item?.artwork_type_title || '').trim();
  if (!Number.isSafeInteger(id) || id<1 || !title || item.api_model!=='artworks' ||
      item.is_public_domain!==true ||
      /\b(weapon|firearm|ammunition|explosive|missile|ballistic|rifle|armament)s?\b/i.test(title+' '+kind)) return null;
  const artist=String(item.artist_title || '').trim().slice(0,160);
  const department=String(item.department_title || '').trim().slice(0,120);
  const date=String(item.date_display || '').trim().slice(0,100);
  const url='https://www.artic.edu/artworks/'+id;
  return {id:'aic-artwork-'+id,name:title.slice(0,500),type:'reference',domain:'arts',
    virtual:true,pack:'aic-artworks',summary:([artist,kind,date].filter(Boolean).join(' · ') || 'Art Institute of Chicago artwork').slice(0,240),
    url,source:'https://api.artic.edu/api/v1/artworks/'+id,tags:['arts','artwork','museum'],pricing:'unknown',reviewedAt:null,
    articSource:{id,artist,department,date,kind,publicDomain:true}};
}
