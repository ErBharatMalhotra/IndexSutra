import {createHash} from 'node:crypto';
export const viewDomains={
  Agriculture:'agriculture',Hydrology:'environment',Environmetrics:'environment',Spatial:'geography',
  SpatioTemporal:'geography',Tracking:'transport',SportsAnalytics:'sports',Finance:'finance',
  ActuarialScience:'finance',Econometrics:'business',ClinicalTrials:'health',MedicalImaging:'health',
  Pharmacokinetics:'health',Epidemiology:'health',Survival:'health',Omics:'biology',Phylogenetics:'biology',
  Paleontology:'geology',ChemPhys:'science',NaturalLanguageProcessing:'languages',Databases:'data',
  OfficialStatistics:'government',WebTechnologies:'development',PackageDevelopment:'development',
  ModelDeployment:'ai',MachineLearning:'ai',HighPerformanceComputing:'infrastructure',Cluster:'infrastructure',
  NetworkAnalysis:'data',DynamicVisualizations:'design',Psychometrics:'education',TeachingStatistics:'education',
  ReproducibleResearch:'science'
};
export function cranTitles(html){
  const entities={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',ndash:'–',mdash:'—',rsquo:'’',lsquo:'‘'};
  const decode=s=>s.replace(/<[^>]*>/g,'').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(all,k)=>{
    if(k[0]==='#'){const n=k[1]?.toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));
      return n>0 && n<=0x10ffff?String.fromCodePoint(n):all;}
    return entities[k] ?? all;
  }).replace(/\s+/g,' ').trim();
  const titles=new Map();
  const re=/<tr>\s*<td><a href="[^"]*\/packages\/([A-Za-z0-9.]+)\/index\.html">[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g;
  for(const m of html.matchAll(re))titles.set(m[1],decode(m[2]));
  return titles;
}
export function cranPackages(text){
  const records=new Map();
  for(const block of text.trim().split(/\r?\n\r?\n/)){
    const fields={};let key='';
    for(const line of block.split(/\r?\n/)){
      const m=line.match(/^([A-Za-z][A-Za-z0-9-]*):\s*(.*)$/);
      if(m){key=m[1];fields[key]=m[2];}else if(key && /^\s/.test(line))fields[key]+=' '+line.trim();
    }
    if(/^[A-Za-z][A-Za-z0-9.]*$/.test(fields.Package || '') && fields.Version && fields.License)
      records.set(fields.Package,fields);
  }
  return records;
}
export function cranName(url){
  try{const u=new URL(url);if(!/(^|\.)r-project\.org$/i.test(u.hostname))return '';
    return (u.pathname.match(/\/web\/packages\/([A-Za-z0-9.]+)(?:\/|$)/i)?.[1] ||
      u.searchParams.get('package') || '').toLowerCase();}catch{return '';}
}
export function cranRecord(name,title,fields,views=[],previousDomain){
  if(!/^[A-Za-z][A-Za-z0-9.]*$/.test(name) || !title || !fields?.Version || !fields.License)return null;
  const domain=previousDomain || Object.entries(viewDomains).find(([v])=>views.includes(v))?.[1] || 'science';
  const hash=createHash('sha256').update(name).digest('hex').slice(0,20);
  const url='https://cran.r-project.org/web/packages/'+name+'/index.html';
  return {id:'cran-'+domain+'-'+hash,name:(name+' · '+title).slice(0,500),type:'software',domain,virtual:true,
    pack:'cran-'+domain,summary:('R package · '+title+' · '+fields.Version).slice(0,240),url,
    source:'https://cran.r-project.org/src/contrib/PACKAGES.gz',tags:[domain,'r','cran','package'],
    pricing:'unknown',reviewedAt:null,cranSource:{name,version:fields.Version.slice(0,100),
      license:fields.License.slice(0,200),published:String(fields.Published || '').slice(0,10),
      views:views.filter(v=>Object.hasOwn(viewDomains,v))}};
}
