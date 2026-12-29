import {createHash} from 'node:crypto';
export function footballDataset(row) {
 if (!/^\d{4}(?:-\d{2})?\/[a-z0-9.-]+\.json$/.test(row?.path || '') ||
     typeof row.name!=='string' || !row.name.trim() || row.name.length>180 ||
     !Number.isSafeInteger(row.matches) || row.matches<1) return null;
 const key=createHash('sha256').update(row.path).digest('hex').slice(0,24), pack='openfootball-sports';
 return {id:pack+'-'+key,pack,name:row.name.trim(),type:'dataset',domain:'sports',virtual:true,
  summary:'OpenFootball fixtures and results · '+row.path.split('/')[0],
  url:'https://github.com/openfootball/football.json/blob/master/'+row.path,
  source:'https://github.com/openfootball/football.json',tags:['football','soccer','fixtures','open-data'],pricing:'unknown',
  openFootballSource:{path:row.path,matches:row.matches,license:'Public Domain'}};
}
