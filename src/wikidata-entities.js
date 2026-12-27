import {createHash} from 'node:crypto';
export const entityClasses=[
 ['Q7889','video game','gaming'],['Q131436','board game','gaming'],['Q8076','video game console','gaming'],
 ['Q141546978','video game franchise','gaming'],['Q193564','game engine','development'],
 ['Q847017','sports club','sports'],['Q483110','stadium','sports'],['Q623109','sports league','sports'],
 ['Q12973014','sports team','sports'],['Q1076486','sports venue','sports'],
 ['Q17451','typeface','design'],['Q32880','architectural style','design'],['Q968159','art movement','arts'],
 ['Q11691','stock exchange','finance'],['Q22687','bank','finance'],['Q18534542','restaurant chain','business'],
 ['Q570116','tourist attraction','travel'],['Q1200957','tourist destination','travel'],
 ['Q30313989','leisure center','lifestyle'],['Q1618899','fashion label','lifestyle'],
 ['Q746549','dish','food'],['Q1778821','cuisine','food'],['Q235352','crop','agriculture'],
 ['Q1254933','astronomical observatory','astronomy'],['Q19723444','mobile phone model','mobile'],
 ['Q115215420','machine learning model','ai'],['Q271680','software framework','development'],
 ['Q176165','database management system','data'],['Q671224','data center','infrastructure'],
 ['Q33506','museum','arts'],['Q3099911','scientific instrument','science'],
 ['Q201658','film genre','media'],['Q30313989','leisure center','lifestyle']
].filter((c,i,a)=>a.findIndex(x=>x[0]===c[0])===i);
export function wikidataEntity(id,classId,label){
 const c=entityClasses.find(x=>x[0]===classId);
 if(!c || !/^Q[1-9][0-9]*$/.test(id) || typeof label!=='string' || !label.trim() ||
  [...label].some(x=>x.charCodeAt(0)<32))return null;
 const [,kind,domain]=c,hash=createHash('sha256').update(id).digest('hex').slice(0,1);
 const pack='wdentity-'+domain+'-'+hash;
 return {id:pack+'-'+id.toLowerCase(),pack,name:label.trim().slice(0,500),type:'reference',domain,virtual:true,
  summary:('Wikidata · '+kind+' · '+id).slice(0,240),url:'https://www.wikidata.org/wiki/'+id,
  source:'https://www.wikidata.org/wiki/Special:EntityData/'+id+'.json',tags:[...new Set([domain,'wikidata','cc0'])],
  pricing:'unknown',reviewedAt:null,wikidataEntitySource:{id,class:classId,license:'CC0-1.0'}};
}

