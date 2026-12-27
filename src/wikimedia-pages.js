import {createHash} from 'node:crypto';
export const wikiProjects=['wikivoyage','wikibooks','wikiversity','wiktionary'];
export const wikiEditions=[
 ...['en','hi','es','fr','de'].flatMap(lang=>['wikivoyage','wikibooks','wikiversity'].map(project=>({lang,project}))),
 {lang:'hi',project:'wiktionary'}
];
export function wikiPage(lang,project,pageId,title){
 if(!wikiEditions.some(e=>e.lang===lang && e.project===project) ||
  !Number.isSafeInteger(pageId) || pageId<1 || typeof title!=='string' || !title.trim() ||
  title.endsWith('/') || title.split('/').some(part=>part==='.' || part==='..') || title.length>255 || [...title].some(c=>c.charCodeAt(0)<32))return null;
 const domain=project==='wikivoyage'?'travel':project==='wiktionary'?'languages':
   project==='wikibooks'?'reading':'education';
 const hash=createHash('sha256').update(lang+':'+project+':'+pageId).digest('hex').slice(0,24);
 const base='wiki-'+project+'-'+lang;
 const pack=base+'-'+hash.slice(0,1);
 const host=lang+'.'+project+'.org';
 const url='https://'+host+'/wiki/'+title.split('/').map(encodeURIComponent).join('/');
 return {id:pack+'-'+hash,pack,name:title.replaceAll('_',' ').slice(0,500),type:'reference',domain,virtual:true,
  summary:('Wikimedia '+project+' page · '+lang+' · '+title.replaceAll('_',' ')).slice(0,240),
  url,source:'https://dumps.wikimedia.org/'+lang+project+'/latest/',
  tags:[domain,'wikimedia',project,'lang-'+lang],pricing:'unknown',reviewedAt:null,
  wikiPageSource:{project,language:lang,pageId,title}};
}

