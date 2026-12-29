import { createHash } from 'node:crypto';

// Search terms also serve as explicit title evidence for the assigned domain.
export const socrataTopics = {
 ai:['artificial intelligence','machine learning'], development:['software','developer'],
 security:['cybersecurity','computer security'], education:['education','schools'],
 design:['urban design','architecture'], media:['film','television'],
 gaming:['video games','recreation games'], reading:['libraries','books'],
 productivity:['workforce','employment'], data:['data inventory','data catalog'],
 science:['scientific research','laboratory'], business:['business licenses','business'],
 infrastructure:['infrastructure','broadband'], mobile:['mobile devices','mobile apps','wireless','cellular'],
 lifestyle:['recreation','quality of life'], general:['public services','community services','municipal'],
 health:['public health','health facilities'], finance:['financial','budget'],
 law:['court','legislation'], environment:['environment','air quality'],
 travel:['tourism','visitor'], food:['food','nutrition'], sports:['sports','athletics'],
 arts:['arts','museums'], history:['historical','historic sites'],
 agriculture:['agriculture','farms'], government:['government','public records'],
 languages:['language','translation'], engineering:['engineering','construction'],
 energy:['energy','electricity'], transport:['transportation','traffic'],
 geography:['geography','geographic'], astronomy:['astronomy','space science'],
 biology:['biodiversity','wildlife'], geology:['geology','geological']
};
export const socrataLicenses = {
 'Public Domain':'https://creativecommons.org/publicdomain/mark/1.0/',
 'Public Domain U.S. Government':'https://creativecommons.org/publicdomain/mark/1.0/',
 'CC0 1.0 Universal':'https://creativecommons.org/publicdomain/zero/1.0/',
 'Creative Commons 1.0 Universal (Public Domain Dedication)':'https://creativecommons.org/publicdomain/zero/1.0/',
 'Creative Commons Attribution 4.0 International':'https://creativecommons.org/licenses/by/4.0/',
 'Creative Commons Attribution 3.0 Unported':'https://creativecommons.org/licenses/by/3.0/'
};
export function socrataRecord(item,domain,term) {
 const r=item?.resource, m=item?.metadata;
 const host=String(m?.domain||'').toLowerCase(), id=String(r?.id||'').toLowerCase();
 const name=typeof r?.name==='string'?r.name.trim():'';
 if(!Object.hasOwn(socrataTopics,domain) || !socrataTopics[domain].includes(term) ||
  !/^[a-z0-9.-]+\.gov$/.test(host) || !/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(id) ||
  r?.type!=='dataset' || r.provenance!=='official' ||
  !Object.hasOwn(socrataLicenses,m?.license) ||
  !name || !name.toLowerCase().includes(term)) return null;
 const key=createHash('sha256').update(host+'/'+id).digest('hex');
 const pack='socrata-'+domain;
 return {id:pack+'-'+key.slice(0,24),pack,name:name.slice(0,500),type:'dataset',domain,virtual:true,
  summary:('Official public data catalog · '+String(r.attribution || host).trim()+' · '+m.license).slice(0,240),url:'https://'+host+'/d/'+id,
  source:'https://api.us.socrata.com/api/catalog/v1',tags:[domain,'open-data','socrata'],
  pricing:'unknown',socrataSource:{host,id,license:m.license,licenseUrl:socrataLicenses[m.license],publisher:String(r.attribution || host).trim().slice(0,200),matchedTerm:term}};
}
