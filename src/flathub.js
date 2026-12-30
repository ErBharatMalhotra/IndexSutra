import {createHash} from 'node:crypto';
const categories=[['Game','gaming'],['Graphics','design'],['Office','productivity'],['AudioVideo','media'],
  ['Development','development'],['Education','education'],['Science','science'],['Medical','health'],
  ['Finance','finance'],['Network','infrastructure'],['System','infrastructure'],['Utility','productivity']];
export function flathubApp(app){
  if(!/^[A-Za-z][A-Za-z0-9_.-]{2,150}$/.test(app?.id || '') || !app.name?.trim() ||
    !Array.isArray(app.arches) || !app.arches.length)return null;
  const domain=categories.find(([c])=>app.categories.includes(c))?.[1] || 'general';
  const hash=createHash('sha256').update(app.id).digest('hex').slice(0,24);
  const pack='flathub-'+domain;
  return {id:pack+'-'+hash,pack,name:app.name.trim(),type:'software',domain,virtual:true,
    summary:'Flathub application · '+app.id,
    url:'https://flathub.org/apps/'+app.id,source:'https://dl.flathub.org/repo/appstream/'+app.arches[0]+'/appstream.xml.gz',
    tags:[domain,'flathub','flatpak'],pricing:'unknown',
    flathubSource:{id:app.id,arches:app.arches,categories:app.categories,projectLicense:app.license}};
}
