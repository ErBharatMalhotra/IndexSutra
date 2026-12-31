export function indiaPostPin(pin,offices,revision,date) {
 if(!/^[1-9][0-9]{5}$/.test(pin) || !/^[a-f0-9]{40}$/.test(revision) || !/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const names=[...new Set(offices.map(o=>String(o.officename || '').trim()).filter(Boolean))];
 const states=[...new Set(offices.map(o=>String(o.statename || '').trim()).filter(Boolean))];
 const districts=[...new Set(offices.map(o=>String(o.districtname || '').trim()).filter(Boolean))];
 if(!names.length)return null;
 const pack='indiapost-'+pin.slice(0,2),url='https://github.com/IndiaPost/pin/blob/'+revision+'/api/v01/csv/'+pin+'.csv';
 return {id:pack+'-'+pin,pack,name:'India PIN '+pin+(states[0]?' · '+states[0]:''),type:'reference',domain:'geography',virtual:true,
  summary:('India Post historical PIN directory · '+districts.join(', ')+' · '+names.length+' offices').slice(0,240),
  url,source:'https://github.com/IndiaPost/pin',tags:['india','postal','pincode','historical'],aliases:[...names,...districts,...states],pricing:'unknown',
  indiaPostSource:{pin,states,districts,officeCount:names.length,sourceDate:date,revision}};
}
