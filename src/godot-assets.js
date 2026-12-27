export function godotAssetId(value) {
  try {
    const url=new URL(value);
    if (url.hostname!=='godotengine.org') return '';
    return url.pathname.match(/^\/asset-library\/asset\/(\d+)\/?$/)?.[1] || '';
  } catch { return ''; }
}
export function godotRecord(item,kind,previousDomain) {
  const id=String(item?.asset_id || ''), name=String(item?.title || '').trim();
  if (!/^\d+$/.test(id) || !name || !['addon','project'].includes(kind)) return null;
  const category=String(item.category || '');
  const domain=previousDomain || (/shader|material|texture|model|3d tools|2d tools|gui/i.test(category) ?
    'design' : /audio/i.test(category) ? 'media' : /scripts|tools/i.test(category) ? 'development' : 'gaming');
  const version=String(item.version_string || '').slice(0,100);
  const engineVersion=String(item.godot_version || '').slice(0,20);
  return {id:'godot-'+domain+'-'+id,name:name.slice(0,500),type:kind==='addon'?'plugin':'project',
    domain,virtual:true,pack:'godot-'+domain,
    summary:('Godot '+kind+' · '+category+' · Godot '+engineVersion).slice(0,240),
    url:'https://godotengine.org/asset-library/asset/'+id,
    source:'https://godotengine.org/asset-library/api/asset/'+id,
    tags:[domain,'godot',kind],aliases:[],pricing:'unknown',reviewedAt:null,
    godotAssetSource:{id,kind,category,engineVersion,version,license:String(item.cost || '').slice(0,150),
      updated:String(item.modify_date || '').slice(0,10)}};
}
