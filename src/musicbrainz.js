export function musicBrainzArtistId(url){
  try{const u=new URL(url);return /^(www\.)?musicbrainz\.org$/i.test(u.hostname) ?
    u.pathname.match(/^\/artist\/([0-9a-f-]{36})\/?$/i)?.[1].toLowerCase() || '' : '';}catch{return '';}
}
export function musicBrainzArtist(item,snapshot){
  const id=String(item?.id || ''),name=String(item?.name || '').trim(),typeId=String(item?.typeId || '');
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) ||
    !name || name.length>500 || !/^\d+$/.test(typeId))return null;
  const shard=id.slice(0,2),pack='mbartist-'+shard,url='https://musicbrainz.org/artist/'+id;
  return {id:pack+'-'+id,name,type:'reference',domain:'media',virtual:true,pack,
    summary:'MusicBrainz artist record',url,source:url,tags:['media','music','musicbrainz','artist'],
    pricing:'unknown',reviewedAt:null,musicbrainzSource:{id,typeId,snapshot,license:'CC0-1.0'}};
}
