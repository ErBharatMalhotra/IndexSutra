import {createHash} from 'node:crypto';
export const OPEN_VSX_SEARCH='https://open-vsx.org/api/-/search';
export function openVsxExtension(item) {
  const namespace=String(item?.namespace || '').toLowerCase(),name=String(item?.name || '').toLowerCase();
  if(!/^[a-z0-9][a-z0-9-]{0,99}$/.test(namespace) || !/^[a-z0-9][a-z0-9-]{0,99}$/.test(name) ||
    typeof item.version!=='string' || !item.version || item.version.length>100 || item.deprecated===true)return null;
  const key=namespace+'.'+name,hash=createHash('sha256').update(key).digest('hex').slice(0,24);
  const pack='open-vsx-'+hash[0],title=typeof item.displayName==='string' && item.displayName.trim() ? item.displayName.trim().slice(0,200) : key;
  return {id:pack+'-'+hash,pack,name:title,type:'plugin',domain:'development',virtual:true,
    summary:('Open VSX extension · '+key+' · '+item.version).slice(0,240),
    url:'https://open-vsx.org/extension/'+namespace+'/'+name,source:'https://open-vsx.org/api/'+namespace+'/'+name,
    tags:['editor','extension','open-vsx'],pricing:'unknown',
    openVsxSource:{namespace,name,version:item.version,namespaceVerified:item.verified===true,
      timestamp:typeof item.timestamp==='string' ? item.timestamp : null}};
}
