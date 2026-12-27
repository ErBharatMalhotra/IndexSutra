import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {entityClasses} from '../src/wikidata-entities.js';
const dir='.cache/wikidata-entities';await mkdir(dir,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const headers={'User-Agent':'IndexSutra/1.0 (https://github.com/ErBharatMalhotra/IndexSutra)','Accept':'application/sparql-results+json'};
async function query(classId,prefix='',exact=false){
 const cache=dir+'/'+classId+'-'+(prefix || 'root')+(exact?'-exact':'')+'.part.json';
 try{const saved=JSON.parse(await readFile(cache,'utf8'));
  if(saved.rows.length!==10001 && Date.now()-Date.parse(saved.checkedAt)<30*86400000)return saved.rows;
 }catch(e){if(e.code!=='ENOENT')throw e;}
 const filter=prefix ? 'FILTER('+ (exact?'STR(?item) = ':'STRSTARTS(STR(?item), ')+
  '"http://www.wikidata.org/entity/'+prefix+'"'+(exact?'':')')+')' : '';
 const q='SELECT ?item ?label WHERE { ?item wdt:P31 wd:'+classId+'; rdfs:label ?label. '+
  'FILTER(LANG(?label)="en") '+filter+' } LIMIT 100001';
 const url=new URL('https://query.wikidata.org/sparql');url.searchParams.set('query',q);url.searchParams.set('format','json');
 for(let attempt=0;attempt<5;attempt++){
  const start=Date.now();let response;
  try{response=await fetch(url,{headers,signal:AbortSignal.timeout(70000)});}
  catch(e){await sleep(15000*(attempt+1));continue;}
  if(response.ok){
   const data=await response.json();
   if(!Array.isArray(data.results?.bindings))throw Error('Invalid Wikidata response');
   const rows=data.results.bindings;
   await writeFile(cache,JSON.stringify({checkedAt:new Date().toISOString(),rows}));
   console.log(classId,prefix || 'root',exact?'exact':'',rows.length,Date.now()-start+'ms');
   await sleep(Math.max(1500,(Date.now()-start)*1.2));
   return rows;
  }
  if([500,502,504].includes(response.status) && !exact){await sleep(15000);return null;}
  if(![429,500,502,503,504].includes(response.status))throw Error('Wikidata HTTP '+response.status);
  await sleep(Math.max(Number(response.headers.get('retry-after'))*1000 || 0,15000*(attempt+1)));
 }
 throw Error('Wikidata query unavailable: '+classId+' '+prefix);
}
async function collect(id,prefix='',exact=false){
 const rows=await query(id,prefix,exact);
 if(rows && rows.length<100001)return rows.map(r=>[r.item.value.split('/').at(-1),r.label.value]);
 if(exact || prefix.length>12)throw Error('Unbounded Wikidata partition');
 const all=[];
 if(prefix)for(const row of await collect(id,prefix,true))all.push(row);
 for(const n of (prefix?'0123456789':'123456789'))for(const row of await collect(id,(prefix || 'Q')+n))all.push(row);
 return all;
}
const manifest={};
for(const [id,label] of entityClasses){
 const file=dir+'/'+id+'.json';let cached;
 try{cached=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!cached || Date.now()-Date.parse(cached.checkedAt)>30*86400000){
  const rows=await collect(id);
  const unique=new Map(rows);
  if(unique.size!==rows.length || rows.some(([q])=>!/^Q[1-9][0-9]*$/.test(q)))throw Error('Invalid Wikidata partition '+id);
  cached={checkedAt:new Date().toISOString(),rows:[...unique].sort(([a],[b])=>a.localeCompare(b))};
  await writeFile(file,JSON.stringify(cached));
 }
 manifest[id]={label,count:cached.rows.length,checkedAt:cached.checkedAt};
 console.log(id,label,cached.rows.length);
}
await writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');

