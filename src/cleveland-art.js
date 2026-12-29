export function clevelandArtwork(item) {
 const id=Number(item?.id), title=typeof item?.title==='string'?item.title.replace(/\s+/g,' ').trim():'',
   accession=item?.accession_number, kind=typeof item?.type==='string'?item.type.trim():'';
 if(!Number.isSafeInteger(id) || id<1 || !title || item.share_license_status!=='CC0' ||
   typeof accession!=='string' || !/^[a-z0-9.()-]+$/i.test(accession) ||
   /\b(weapon|firearm|ammunition|explosive|missile|ballistic|rifle|armament|sword|dagger|gun)s?\b/i.test(title+' '+kind))return null;
 const date=typeof item.creation_date==='string'?item.creation_date.trim().slice(0,100):'';
 return {id:'cleveland-art-'+id,pack:'cleveland-artworks',name:title.slice(0,500),type:'reference',domain:'arts',virtual:true,
  summary:[kind,date,'Cleveland Museum of Art'].filter(Boolean).join(' · ').slice(0,240),
  url:'https://www.clevelandart.org/art/'+accession,source:'https://www.clevelandart.org/open-access',
  tags:['artwork','museum','cleveland'],pricing:'unknown',clevelandSource:{id,accession,kind:kind.slice(0,100),date,license:'CC0'}};
}
