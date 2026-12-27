import {createHash} from 'node:crypto';
const categoryDomains={
 'Games':'gaming','Graphics':'design','Multimedia':'media','Science & Education':'education',
 'Security':'security','Sports & Health':'health','Development':'development','Money':'finance'
};
export function fdroidApp(id, pkg){
 if(!/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+$/.test(id) || id.length>255)return null;
 const m=pkg?.metadata, name=String(m?.name?.['en-US'] || m?.name?.en || '').trim();
 const versions=Object.values(pkg?.versions || {}).filter(v=>Number.isSafeInteger(v?.manifest?.versionCode));
 if(!name || !versions.length)return null;
 const latest=versions.reduce((a,b)=>a.manifest.versionCode>b.manifest.versionCode?a:b);
 const categories=Array.isArray(m.categories)?m.categories.filter(v=>typeof v==='string').slice(0,12):[];
 const domain=categories.map(c=>categoryDomains[c]).find(Boolean) || 'mobile';
 const hash=createHash('sha256').update(id).digest('hex').slice(0,24);
 const url='https://f-droid.org/en/packages/'+id+'/';
 return {id:'fdroid-'+domain+'-'+hash,name:name.slice(0,500),type:'software',domain,virtual:true,pack:'fdroid-'+domain,
  summary:('Android app · '+(categories.join(' / ') || 'F-Droid')+' · '+id).slice(0,240),
  url,source:'https://f-droid.org/repo/index-v2.json',tags:[...new Set(['android','fdroid',domain])],
  pricing:'unknown',reviewedAt:null,fdroidSource:{package:id,categories,license:String(m.license || '').slice(0,120),
  version:String(latest.manifest.versionName || '').slice(0,100),versionCode:latest.manifest.versionCode,
  minSdk:latest.manifest.usesSdk?.minSdkVersion || null,
  updated:Number.isFinite(m.lastUpdated)?new Date(m.lastUpdated).toISOString().slice(0,10):null}};
}
export function fdroidId(url){
 try{const u=new URL(url);return u.hostname==='f-droid.org' ? decodeURIComponent(u.pathname.match(/^\/(?:[a-z-]+\/)?packages\/([^/]+)\/?$/i)?.[1] || '').toLowerCase() : '';}catch{return '';}
}

