export const pmcQueries={
 health:'clinical medicine OR public health',biology:'molecular biology OR ecology',
 agriculture:'crop science OR agriculture',environment:'climate change OR environmental science',
 food:'nutrition OR food science',engineering:'biomedical engineering OR medical devices',
 data:'bioinformatics OR biomedical databases',ai:'machine learning OR artificial intelligence',
 science:'biomedical research OR life sciences',education:'medical education OR science education',
 finance:'health economics OR health expenditure',languages:'linguistics OR language processing'
};
export function europePmcArticle(item,domain) {
 const id=String(item?.id || ''),doi=String(item?.doi || '').trim().toLowerCase();
 const title=String(item?.title || '').replace(/\s+/g,' ').trim();
 const license=String(item?.license || '').toLowerCase().replace(/-/g,' ').trim();
 const types=item?.pubTypeList?.pubType || [];
 if(!Object.hasOwn(pmcQueries,domain) || item?.source!=='MED' || !/^\d+$/.test(id) ||
   !/^10\.\d{4,9}\/\S+$/.test(doi) || !title || !['cc by','cc0'].includes(license) ||
   item.isOpenAccess!=='Y' || item.isRetracted==='Y' ||
   !Array.isArray(types) || !types.some(t=>['Journal Article','Review','review-article','research-article'].includes(t)) ||
   types.some(t=>/retract|editorial|correction|comment/i.test(t)))return null;
 const year=/^\d{4}$/.test(String(item.pubYear))?String(item.pubYear):'';
 const author=String(item.authorString || '').slice(0,300);
 const journal=String(item.journalTitle || '').slice(0,180);
 const url='https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/');
 return {id:'epmc-'+domain+'-'+id,pack:'epmc-'+domain,name:title.slice(0,500),type:'paper',domain,virtual:true,
   summary:('Europe PMC article · '+[journal,year].filter(Boolean).join(' · ')).slice(0,240),
   url,source:'https://europepmc.org/article/MED/'+id,tags:[domain,'research','open-access'],pricing:'unknown',
   europePmcSource:{id,doi,license:license==='cc0'?'CC0':'CC BY',year,author,journal}};
}
