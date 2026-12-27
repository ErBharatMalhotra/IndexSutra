import {createHash} from 'node:crypto';
export function eiaSeries(item,dataset){
 const id=String(item?.series_id || ''),name=String(item?.name || '').trim();
 if(!/^[A-Z0-9_]+(?:\.[A-Za-z0-9_-]+)+$/.test(id) || id.length>150 || !name || item.copyright!=='None' ||
   !/^[A-Z0-9_]+$/.test(dataset))return null;
 const hash=createHash('sha256').update(id).digest('hex').slice(0,24);
 const pack='eia-'+dataset.toLowerCase()+'-'+hash.slice(0,dataset==='ELEC'?2:1);
 return {id:pack+'-'+hash,name:name.slice(0,500),type:'dataset',
   domain:dataset==='EMISS'?'environment':'energy',virtual:true,pack,
   summary:('U.S. EIA series · '+id+' · '+String(item.units || 'Units not recorded')).slice(0,240),
   url:'https://api.eia.gov/v2/seriesid/'+encodeURIComponent(id),
   source:'https://www.eia.gov/opendata/bulk-downloads.php',tags:['energy','eia','time-series'],
   pricing:'unknown',reviewedAt:null,access:{auth:'api-key',cors:'unknown'},eiaSource:{id,dataset,units:String(item.units || '').slice(0,120),
     frequency:String(item.f || '').slice(0,20),start:String(item.start || '').slice(0,20),
     end:String(item.end || '').slice(0,20),updated:String(item.last_updated || '').slice(0,40)}};
}
export function eiaSeriesId(url){
 try{const u=new URL(url);return u.hostname==='api.eia.gov' ?
   decodeURIComponent(u.pathname.match(/^\/v2\/seriesid\/([^/]+)\/?$/)?.[1] || '') : '';}catch{return '';}
}
