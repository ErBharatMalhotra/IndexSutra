export function usgsPublication(item){
 const id=String(item?.indexId || ''),title=String(item?.title || '').trim();
 if(!/^[a-z0-9-]+$/.test(id)||!title||item?.publicationType?.text!=='Report'||item?.publicationSubtype?.text!=='USGS Numbered Series')return null;
 return {id:'usgs-report-'+id,pack:'usgs-reports',name:title.slice(0,500),type:'reference',domain:'geology',virtual:true,
  summary:('USGS '+String(item.seriesTitle?.text || 'Report')+' · '+String(item.publicationYear || '')).slice(0,240),
  url:'https://pubs.usgs.gov/publication/'+id,source:'https://pubs.usgs.gov/pubs-services/publication/',
  tags:['usgs','geology','report'],pricing:'unknown',usgsReportSource:{id,doi:item.doi || null,year:item.publicationYear || null,series:item.seriesTitle?.text || null}};
}
