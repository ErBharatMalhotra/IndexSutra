export function agrovocConcept(id,labels){
  if(!/^\d+$/.test(id) || typeof labels?.en!=='string' || !labels.en.trim())return null;
  const pack='agrovoc-'+(Number(id)%64).toString(16).padStart(2,'0');
  const translations=Object.fromEntries(['en','fr','es','ar','ru','zh']
    .filter(k=>typeof labels[k]==='string' && labels[k].trim()).map(k=>[k,labels[k].trim()]));
  return {id:pack+'-c-'+id,pack,name:translations.en,type:'reference',domain:'agriculture',virtual:true,
    summary:'FAO AGROVOC agricultural thesaurus concept · c_'+id,
    url:'https://agrovoc.fao.org/browse/agrovoc/en/page/c_'+id,
    source:'https://aims.fao.org/standards/agrovoc/access-agrovoc',
    tags:['agriculture','agrovoc','fao','thesaurus'],
    aliases:[...new Set(Object.values(translations))].filter(v=>v!==translations.en),
    pricing:'unknown',agrovocSource:{id:'c_'+id,labels:translations,license:'CC-BY-IGO-3.0'}};
}
