import {fdroidApp} from './fdroid.js';
export function izzyApp(id,pkg){
 const row=fdroidApp(id,pkg);if(!row)return null;
 const hash=row.id.split('-').at(-1);
 return {...row,id:'izzy-app-'+hash,pack:'izzy-mobile',domain:'mobile',
  url:'https://apt.izzysoft.de/fdroid/index/apk/'+id,
  source:'https://apt.izzysoft.de/fdroid/repo/index-v2.json',tags:['android','izzyondroid','mobile'],
  fdroidSource:undefined,izzySource:row.fdroidSource};
}
