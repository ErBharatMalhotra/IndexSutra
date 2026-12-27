import{createHash}from'node:crypto';
const categories={
 'artificial-intelligence':'ai','computer-vision':'ai','cryptography':'security','security':'security',
 'authentication':'security','database':'data','database-implementations':'data',
 'game-development':'gaming','games':'gaming','game-engines':'gaming','emulators':'gaming',
 'graphics':'design','gui':'design','rendering':'design','finance':'finance',
 'science':'science','mathematics':'science','aerospace':'engineering','automotive':'engineering',
 'embedded':'engineering','hardware-support':'engineering','network-programming':'infrastructure',
 'virtualization':'infrastructure','os':'infrastructure','multimedia':'media',
 'internationalization':'languages','localization':'languages','text-editors':'productivity'
};
const priority=['ai','security','gaming','finance','data','design','science','engineering','infrastructure','media','languages','productivity'];
export function crateRecord(item){
 const id=item?.id,name=item?.name;
 if(!Number.isSafeInteger(id) || id<1 || typeof name!=='string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(name) ||
  typeof item.version!=='string' || !item.version || !Array.isArray(item.categories))return null;
 const cats=item.categories.filter(c=>typeof c==='string' && /^[a-z0-9:-]+$/.test(c)).slice(0,20);
 const domains=new Set(cats.map(c=>categories[c.split('::')[0]]).filter(Boolean));
 const domain=priority.find(d=>domains.has(d)) || 'development';
 const hash=createHash('sha256').update(String(id)).digest('hex').slice(0,1);
 const pack='crate-'+domain+'-'+hash,url='https://crates.io/crates/'+name;
 return {id:pack+'-'+id,pack,name,type:'software',domain,virtual:true,
  summary:('Rust crate · '+item.version+(cats.length?' · '+cats.slice(0,3).join(', '):'')).slice(0,240),
  url,source:'https://crates.io/api/v1/crates/'+name,tags:[...new Set([domain,'rust','crate'])],
  pricing:'unknown',reviewedAt:null,crateSource:{id,name,version:item.version.slice(0,100),
    license:String(item.license || '').slice(0,120),categories:cats,updated:String(item.updated || '').slice(0,10)}};
}

