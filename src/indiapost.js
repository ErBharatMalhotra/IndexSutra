export const INDIA_POST_MIRROR='https://ndp.ckan.civicdatalab.in/dataset/9cfd12ca-d2c9-43d1-b337-41255071235a/resource/3f78a17a-5f7a-4c6d-8159-adac3346e7d8/download/pincode_30052019.csv';
export const INDIA_POST_LICENSE='https://data.gov.in/Godl';
export function indiaPostPin(pin,offices,revision,date,{governmentCsv=false}={}) {
 if(!/^[1-9][0-9]{5}$/.test(pin) || !(governmentCsv ? /^[a-f0-9]{64}$/ : /^[a-f0-9]{40}$/).test(revision) || !/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const names=[...new Set(offices.map(o=>String(o.officename || '').trim()).filter(Boolean))];
 const states=[...new Set(offices.map(o=>String(o.statename || '').trim()).filter(Boolean))];
 const districts=[...new Set(offices.map(o=>String(o.districtname || '').trim()).filter(Boolean))];
 if(!names.length)return null;
 const pack='indiapost-'+pin.slice(0,2),url=governmentCsv ? 'https://api.postalpincode.in/pincode/'+pin :
  'https://github.com/IndiaPost/pin/blob/'+revision+'/api/v01/csv/'+pin+'.csv';
 return {id:pack+'-'+pin,pack,name:'India PIN '+pin+(states[0]?' · '+states[0]:''),type:'reference',domain:'geography',virtual:true,
  summary:('India Post historical PIN directory · '+districts.join(', ')+' · '+names.length+' offices').slice(0,240),
  url,source:governmentCsv ? 'https://data.gov.in/catalog/all-india-pincode-directory' : 'https://github.com/IndiaPost/pin',
  tags:['india','postal','pincode','historical'],aliases:[...names,...districts,...states],pricing:'unknown',
  indiaPostSource:{pin,states,districts,officeCount:names.length,sourceDate:date,
    ...(governmentCsv ? {contentSha256:revision,mirrorUrl:INDIA_POST_MIRROR,licenseUrl:INDIA_POST_LICENSE,
      lookupProvider:'PostalPINCode.in (third party)',dateBasis:'CSV filename'} : {revision})}};
}
