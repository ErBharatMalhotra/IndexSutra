export const F1DB_LICENSE='https://creativecommons.org/licenses/by/4.0/';
export function f1Record(kind,row,revision,paths){
  if(!/^[a-f0-9]{40}$/.test(revision) || !['races','circuits','constructors','drivers'].includes(kind))return null;
  const slug=String(row?.slug || ''),name=String(row?.name || '').trim();
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !name)return null;
  let key=slug,path,detail;
  if(kind==='races'){
    if(!Number.isSafeInteger(row.id) || !Number.isSafeInteger(row.year) || !Number.isSafeInteger(row.round) ||
      row.year<1950 || row.round<1)return null;
    key=String(row.id);
    path='src/data/seasons/'+row.year+'/races/'+String(row.round).padStart(2,'0')+'-'+slug+'/race.yml';
    detail=[row.year,row.circuit].filter(Boolean).join(' · ');
  }else{
    path='src/data/'+kind+'/'+slug+'.yml';
    detail=[row.place,row.country].filter(Boolean).join(' · ');
  }
  if(!paths.has(path))return null;
  const url='https://github.com/f1db/f1db/blob/'+revision+'/'+path;
  return {id:'f1db-'+kind+'-'+key,pack:'f1db-sports',name:(kind==='races'?row.year+' '+name:name).slice(0,200),
    type:'reference',domain:'sports',virtual:true,summary:('F1DB · '+kind.slice(0,-1)+' · '+detail).slice(0,240),
    url,source:'https://github.com/f1db/f1db',tags:['formula-1','motorsport','f1db',kind],pricing:'unknown',
    f1dbSource:{kind,identifier:key,revision,license:'CC-BY-4.0',attribution:'F1DB contributors',
      year:kind==='races'?row.year:null,country:row.country || null}};
}
