import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {onetRecord} from '../src/onet.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/onet-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const page=await fetch('https://www.onetcenter.org/database.html',{signal:AbortSignal.timeout(90000)});
if(!page.ok)throw Error('O*NET index HTTP '+page.status);
const version=(await page.text()).match(/db_(\d+_\d+)_json\/occupation_data\.json/)?.[1];
if(!version)throw Error('Missing O*NET release');
const groups=new Map(),hash=createHash('sha256'),seen=new Set(),counts={};
const titlesResponse=await fetch('https://www.onetcenter.org/dl_files/database/db_'+version+'_json/job_titles.json',
 {signal:AbortSignal.timeout(180000)});
if(!titlesResponse.ok)throw Error('O*NET job titles HTTP '+titlesResponse.status);
const titlesText=await titlesResponse.text();hash.update(titlesText);
const titleTable=JSON.parse(titlesText);
if(titleTable.table_id!=='job_titles' || !Array.isArray(titleTable.row) || titleTable.row.length<10000)
 throw Error('Incomplete O*NET job titles');
const aliases=new Map();
for(const row of titleTable.row){
 const name=String(row.job_title || '').trim();
 if(!name || name.length>160 || /\b(weapons?|firearms?|ammunition|explosives?|missiles?|rifles?|guns?)\b/i.test(name))continue;
 if(!aliases.has(row.onetsoc_code))aliases.set(row.onetsoc_code,new Set());
 aliases.get(row.onetsoc_code).add(name);
}
const skills=new Map();
for(const file of ['essential_skills','transferable_skills']){
 const response=await fetch('https://www.onetcenter.org/dl_files/database/db_'+version+'_json/'+file+'.json',
  {signal:AbortSignal.timeout(180000)});
 if(!response.ok)throw Error('O*NET '+file+' HTTP '+response.status);
 const text=await response.text();hash.update(text);
 const table=JSON.parse(text);
 if(table.table_id!==file || !Array.isArray(table.row) || table.row.length<10000)throw Error('Incomplete '+file);
 for(const row of table.row){
  if(row.scale_id!=='IM' || row.recommend_suppress==='Y' || row.not_relevant==='Y' ||
    !Number.isFinite(row.data_value) || !row.element_name)continue;
  if(!skills.has(row.onetsoc_code))skills.set(row.onetsoc_code,[]);
  skills.get(row.onetsoc_code).push({name:row.element_name,importance:row.data_value,element:row.element_id,table:file});
 }
}
for(const list of skills.values())list.sort((a,b)=>b.importance-a.importance || a.element.localeCompare(b.element));
for(const [file,kind] of [['occupation_data','occupation'],['task_statements','task']]){
 const response=await fetch('https://www.onetcenter.org/dl_files/database/db_'+version+'_json/'+file+'.json',
  {signal:AbortSignal.timeout(180000)});
 if(!response.ok)throw Error('O*NET '+file+' HTTP '+response.status);
 const text=await response.text();hash.update(text);
 const data=JSON.parse(text);if(data.table_id!==file || !Array.isArray(data.row))throw Error('Invalid O*NET table');
 counts[kind]=0;
 for(const row of data.row){
  const item=onetRecord(kind,row,version.replace('_','.'));
  if(!item || seen.has(item.id))continue;
  if(kind==='occupation'){
   item.aliases=[...(aliases.get(row.onetsoc_code) || [])].sort().slice(0,150);
   item.onetSource.skills=(skills.get(row.onetsoc_code) || []).slice(0,10);
  }
  seen.add(item.id);counts[kind]++;
  if(!groups.has(item.pack))groups.set(item.pack,[]);
  groups.get(item.pack).push(item);
 }
}
if(counts.occupation<800 || counts.task<5000 || old.counts && counts.task<old.counts.task*0.9)throw Error('Incomplete O*NET snapshot');
const specs=[];
for(const [id,rows] of groups){
 rows.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(rows)));
 specs.push({id,file,domain:rows[0].domain,source:'onet',prefix:id+'-'});
}
await replaceSourcePacks('onet',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),version,counts,sha256:hash.digest('hex'),
 license:'CC BY 4.0',source:'https://www.onetcenter.org/database.html'},null,2)+'\n');
console.log(counts);
