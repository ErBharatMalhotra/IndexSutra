import {createHash} from 'node:crypto';
export const npmTopics={development:['typescript','javascript','developer-tools'],ai:['machine-learning','llm'],
 security:['cryptography','security'],data:['database','data-visualization'],infrastructure:['devops','kubernetes'],
 design:['design-system','css'],gaming:['game-engine'],mobile:['react-native','android'],
 education:['education'],productivity:['task-runner','automation'],media:['video','audio'],
 science:['scientific-computing'],business:['accounting'],finance:['finance'],languages:['translation'],
 engineering:['robotics'],food:['nutrition']};
export function npmPackage(item,domain,keyword){
 const p=item?.package,name=p?.name;
 if(!npmTopics[domain]?.includes(keyword)||typeof name!=='string'||name.length>214||
  !/^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(name)||
  typeof p.version!=='string'||!Array.isArray(p.keywords)||!p.keywords.includes(keyword))return null;
 const hash=createHash('sha256').update(name).digest('hex'),pack='npm-'+domain;
 return {id:pack+'-'+hash.slice(0,24),pack,name,type:'software',domain,virtual:true,
  summary:('npm package · '+p.version+' · '+keyword).slice(0,240),
  url:'https://www.npmjs.com/package/'+name,source:'https://registry.npmjs.org/-/v1/search',
  tags:['npm',keyword,domain],pricing:'unknown',
  npmSource:{name,version:p.version,keyword,license:typeof p.license==='string'?p.license.slice(0,100):null}};
}

// Refresh mutable registry fields without moving an existing listing between packs.
export function refreshNpmPackage(existing, incoming) {
 if (!existing?.npmSource || existing.name !== incoming?.name) return existing;
 const {version,license}=incoming.npmSource;
 const keyword=existing.npmSource.keyword;
 return {...existing,summary:('npm package · '+version+' · '+keyword).slice(0,240),
  npmSource:{...existing.npmSource,version,license}};
}
