import { createHash } from 'node:crypto';
const categoryDomain=[
  ['machine_learning','ai'],['security','security'],['financial','finance'],['payment','finance'],
  ['location','geography'],['transport','transport'],['education','education'],['media','media'],
  ['entertainment','media'],['developer_tools','development'],['analytics','data'],['open_data','data'],
  ['ecommerce','business'],['enterprise','business'],['marketing','business'],['customer_relation','business'],
  ['time_management','productivity'],['project_management','productivity'],['collaboration','productivity'],
  ['email','productivity'],['messaging','media'],['text','languages'],['cloud','infrastructure'],
  ['hosting','infrastructure'],['storage','infrastructure'],['iot','mobile'],['telecom','infrastructure']
];
function httpsUrl(value) {
  try {
    const u=new URL(value);
    return u.protocol==='https:' && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
export function apisGuruRecord(key, item, existingDomain) {
  const version=item?.versions?.[item.preferred], info=version?.info;
  const title=String(info?.title || '').replace(/\s+/g,' ').trim();
  const spec=httpsUrl(version?.swaggerUrl);
  if (!key || !title || !spec || !spec.startsWith('https://api.apis.guru/v2/specs/') ||
      /\b(weapon|firearm|ammunition|explosive|missile|ballistic|rifle|armament)s?\b/i.test(title)) return null;
  const categories=[...new Set((Array.isArray(info['x-apisguru-categories']) ? info['x-apisguru-categories'] : [])
    .filter(c => typeof c==='string' && /^[a-z][a-z0-9_]{1,40}$/.test(c)))];
  const domain=existingDomain || categoryDomain.find(([category]) => categories.includes(category))?.[1] || 'general';
  const hash=createHash('sha256').update(key).digest('hex').slice(0,20);
  const docs=httpsUrl(version.externalDocs?.url);
  const origin=httpsUrl(info['x-origin']?.[0]?.url);
  return {id:'apisguru-'+domain+'-'+hash,name:title.slice(0,500),type:'api',domain,
    virtual:true,pack:'apisguru-'+domain,summary:('OpenAPI specification'+
      (version.openapiVer ? ' '+version.openapiVer : '')+(categories.length ? ' · '+categories.join(', ') : '')).slice(0,240),
    url:spec,source:'https://api.apis.guru/v2/list.json',tags:[domain,'api','openapi',
      ...categories.map(c => c.replaceAll('_','-'))].filter((v,i,a) => a.indexOf(v)===i),
    pricing:'unknown',reviewedAt:null,apisGuruSource:{key,version:String(item.preferred),
      openapiVersion:String(version.openapiVer || ''),updated:String(version.updated || '').slice(0,10),
      categories,...(docs ? {docs} : {}),...(origin ? {origin} : {})}};
}
