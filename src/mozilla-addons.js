const categories={
  'web-development':'development','privacy-security':'security','appearance':'design',
  'games-entertainment':'gaming','language-support':'languages','photos-music-videos':'media',
  'feeds-news-blogging':'media','shopping':'business','search-tools':'productivity',
  'download-management':'productivity','bookmarks':'productivity','tabs':'productivity',
  'social-communication':'productivity','alerts-updates':'productivity','other':'general'
};
export const addonCategories=Object.keys(categories);
export function addonRecord(item,category,previousDomain) {
  const domain=previousDomain || categories[category];
  const id=item?.id, slug=String(item?.slug || ''), name=String(item?.name?.['en-US'] || '').trim();
  if (!domain || !Number.isSafeInteger(id) || id<=0 || !/^[a-z0-9][a-z0-9-]*$/.test(slug) ||
      !name || item.type!=='extension' || item.status!=='public' || item.is_disabled ||
      item.is_experimental || item.current_version?.file?.status!=='public') return null;
  const version=String(item.current_version?.version || '').slice(0,100);
  const url='https://addons.mozilla.org/firefox/addon/'+slug+'/';
  return {id:'amo-'+domain+'-'+id,name:name.slice(0,500),type:'plugin',domain,virtual:true,pack:'amo-'+domain,
    summary:('Firefox extension · '+category+(version ? ' · '+version : '')).slice(0,240),
    url,source:'https://addons.mozilla.org/api/v5/addons/addon/'+id+'/',
    tags:[domain,'firefox','extension'],aliases:[slug],pricing:'unknown',reviewedAt:null,
    mozillaAddonSource:{id,slug,category,version,license:item.current_version?.license?.slug || null,
      updated:String(item.last_updated || '').slice(0,10),
      android:Boolean(item.current_version?.compatibility?.android)}};
}
export function addonSlug(url) {
  try {
    const u=new URL(url);
    if (u.hostname!=='addons.mozilla.org') return '';
    return u.pathname.match(/\/firefox\/addon\/([a-z0-9-]+)\/?$/i)?.[1].toLowerCase() || '';
  } catch { return ''; }
}
