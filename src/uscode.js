import {createHash} from 'node:crypto';
export function usCodeIdentifier(url){
  try{
    const u=new URL(url);
    if(u.hostname!=='uscode.house.gov')return '';
    const m=u.pathname.match(/^\/us\/usc\/(?:[0-9]+-[0-9]+(?:not[0-9]+)?\/)?t(\d+[a-z]?)\/s([0-9A-Za-z.-]+)\/?$/i);
    return m?'/us/usc/t'+m[1].toLowerCase()+'/s'+m[2].toLowerCase():'';
  }catch{return '';}
}
export function usCodeSection(item,release){
  const title=String(item?.title || '').toLowerCase(),section=String(item?.section || '').toLowerCase();
  const heading=String(item?.heading || '').trim();
  if(!/^\d+[a-z]?$/.test(title) || !/^[0-9a-z.-]+$/.test(section) || !heading || heading.length>500)return null;
  const identifier='/us/usc/t'+title+'/s'+section;
  if(String(item.identifier).toLowerCase()!==identifier)return null;
  if(!/^[0-9]+-[0-9]+(?:not[0-9]+)?$/.test(release))return null;
  const url=new URL('https://uscode.house.gov/us/usc/'+release+'/t'+title+'/s'+section+'/');
  const pack='uscode-t'+title,hash=createHash('sha256').update(identifier).digest('hex').slice(0,20);
  return {id:pack+'-'+hash,name:('US Code title '+title+', § '+section+' · '+heading).slice(0,500),
    type:'reference',domain:'law',virtual:true,pack,summary:('United States Code · Title '+title+' · Section '+section+' · '+heading).slice(0,240),
    url:url.href,source:'https://uscode.house.gov/download.html',tags:['law','us-code','federal-law'],
    pricing:'unknown',reviewedAt:null,usCodeSource:{identifier,title,section,heading,release}};
}
