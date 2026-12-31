import {createHash} from 'node:crypto';

export const SMITHSONIAN_BASE='https://smithsonian-open-access.s3-us-west-2.amazonaws.com/metadata/edan/';
export const SMITHSONIAN_UNITS={
 chndm:['design','Cooper Hewitt Smithsonian Design Museum'],
 nmnhbirds:['biology','National Museum of Natural History · Birds'],
 nmnhbotany:['biology','National Museum of Natural History · Botany'],
 nmnhminsci:['geology','National Museum of Natural History · Mineral Sciences'],
 nmnhpaleo:['geology','National Museum of Natural History · Paleobiology'],
 nmah:['history','National Museum of American History'],
 npm:['transport','National Postal Museum'],
 npg:['arts','National Portrait Gallery'],
 saam:['arts','Smithsonian American Art Museum'],
 sil:['reading','Smithsonian Libraries and Archives'],
 nmnheducation:['education','National Museum of Natural History · Education'],
 cfchfolklife:['media','Smithsonian Center for Folklife and Cultural Heritage'],
 fbr:['science','Field Book Project']
};

function clean(value) {
 return typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"')
  .replace(/&#39;|&apos;/gi,"'").replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim():'';
}
function recordUrl(value) {
 try {
  const u=new URL(value);if(u.protocol==='http:')u.protocol='https:';
  if(u.protocol!=='https:' || u.username || u.password || !/(^|\.)(si\.edu|n2t\.net)$/.test(u.hostname))return null;
  return u.href;
 }catch{return null;}
}
export function smithsonianRecord(raw,unit,shard) {
 const info=SMITHSONIAN_UNITS[unit],d=raw?.content?.descriptiveNonRepeating;
 if(!info || !/^[a-f0-9]{2}$/.test(shard) || d?.metadata_usage?.access!=='CC0' ||
    String(d.unit_code || raw.unitCode).toLowerCase()!==unit)return null;
 const recordId=clean(d.record_ID),name=clean(d.title?.content || raw.title);
 const url=recordUrl(d.guid) || recordUrl(d.record_link);
 if(!recordId || !name || !url || recordId.length>200)return null;
 const hash=createHash('sha256').update(unit+'/'+recordId).digest('hex').slice(0,20);
 const pack='smithsonian-'+unit+'-'+shard;
 return {id:pack+'-'+hash,pack,name:name.slice(0,200),type:'reference',domain:info[0],virtual:true,
  summary:('Smithsonian collection · '+info[1]+' · '+name).slice(0,240),
  url,source:SMITHSONIAN_BASE+unit+'/'+shard+'.txt',
  tags:['smithsonian','museum','cc0',unit],pricing:'unknown',
  smithsonianSource:{recordId,unit,collection:info[1],license:'CC0',
   licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/'}};
}
