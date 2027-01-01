import {createHash} from 'node:crypto';
export const NYC_PARKS='https://data.cityofnewyork.us/d/enfh-gkve';
export const NYC_SPORTS='https://data.cityofnewyork.us/d/qnem-b8re';
export const PARK_FIELDS='signname,name311,gispropnum,borough,typecategory,subcategory,retired,acres';
export const SPORT_FIELDS='system,gispropnum,borough,primary_sport,featurestatus,accessible,field_lighted,surface_type,field_number,basketball,tennis,cricket,handball,pickleball,regulation_soccer,nonregulation_soccer,track_and_field,volleyball,adult_baseball,adult_softball,adult_football,youth_football,flagfootball,hockey,lacrosse,rugby,bocce,frisbee,kickball,netball';
const boroughs={B:'Brooklyn',X:'Bronx',M:'Manhattan',Q:'Queens',R:'Staten Island'};
const sports={basketball:'Basketball',tennis:'Tennis',cricket:'Cricket',handball:'Handball',pickleball:'Pickleball',
  regulation_soccer:'Soccer',nonregulation_soccer:'Soccer',track_and_field:'Track and field',
  volleyball:'Volleyball',adult_baseball:'Baseball',adult_softball:'Softball',adult_football:'American football',
  youth_football:'American football',flagfootball:'Flag football',hockey:'Hockey',lacrosse:'Lacrosse',
  rugby:'Rugby',bocce:'Bocce',frisbee:'Flying disc',kickball:'Kickball',netball:'Netball'};
const clean=s=>String(s || '').replace(/\s+/g,' ').trim();
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,24);
function recordUrl(dataset,field,value){
  const url=new URL('https://data.cityofnewyork.us/resource/'+dataset+'.json');
  url.searchParams.set(field,value);return url.href;
}
export function nycPark(row){
  const key=clean(row?.gispropnum),name=clean(row?.signname || row?.name311),borough=boroughs[row?.borough];
  if(!/^[A-Z][0-9]{3,5}[A-Z]?$/.test(key) || !name || !borough || row.retired!==false)return null;
  const category=clean(row.typecategory),acres=Number(row.acres);
  return {id:'nyc-park-'+key.toLowerCase(),pack:'nyc-parks',name:name.slice(0,200),type:'reference',
    domain:'lifestyle',virtual:true,summary:('NYC Parks · '+borough+' · '+category).slice(0,240),
    url:recordUrl('enfh-gkve','gispropnum',key),source:NYC_PARKS,tags:['nyc','parks','recreation'],pricing:'unknown',
    nycParkSource:{id:key,borough,category,subcategory:clean(row.subcategory),
      acres:row.acres!=null && row.acres!=='' && Number.isFinite(acres) && acres>=0?acres:null}};
}
export function nycSport(row,parkNames){
  const key=clean(row?.system),park=clean(row?.gispropnum),borough=boroughs[row?.borough];
  if(!key || key.length>120 || !/^[A-Z][0-9]{3,5}[A-Z]?$/.test(park) || !borough || row.featurestatus!=='Active')return null;
  const activities=[...new Set(Object.entries(sports).filter(([field])=>row[field]===true).map(([,name])=>name))];
  if(!activities.length)return null;
  const parkName=parkNames.get(park) || park,field=clean(row.field_number);
  return {id:'nyc-athletic-'+hash(key),pack:'nyc-athletics',name:(parkName+' · '+activities.join(' / ')+(field?' · Facility '+field:'')).slice(0,200),
    type:'reference',domain:'sports',virtual:true,summary:('NYC athletic facility · '+borough+' · '+activities.join(', ')).slice(0,240),
    url:recordUrl('qnem-b8re','system',key),source:NYC_SPORTS,tags:['nyc','sports','recreation'],pricing:'unknown',
    nycSportSource:{id:key,park,borough,activities,accessible:row.accessible ?? null,lighted:row.field_lighted ?? null,surface:clean(row.surface_type)}};
}
