export function smallBodyRecord(fields,values) {
 if(!Array.isArray(fields)||!Array.isArray(values))return null;
 const data=Object.fromEntries(fields.map((f,i)=>[f,values[i]]));
 const spkid=String(data.spkid || ''), name=String(data.name || '').trim(), kind=String(data.kind || '');
 if(!/^\d{7,10}$/.test(spkid)||!name||name.length>160||!['an','au','cn','cu'].includes(kind))return null;
 const fullName=String(data.full_name || name).trim().slice(0,200), orbitClass=String(data.class || '').slice(0,12);
 return {id:'jpl-small-body-'+spkid,pack:'jpl-small-bodies',name:fullName,type:'reference',domain:'astronomy',virtual:true,
  summary:'JPL small-body catalog · '+name+' · '+orbitClass,
  url:'https://ssd-api.jpl.nasa.gov/sbdb.api?spk='+spkid,source:'https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html',
  tags:['nasa','jpl','small-body',kind.startsWith('a')?'asteroid':'comet'],pricing:'unknown',
  jplSource:{spkid,name,kind,orbitClass}};
}
