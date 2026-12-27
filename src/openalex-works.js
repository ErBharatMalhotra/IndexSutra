import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

export function doiKey(value) {
  const match=String(value || '').match(/^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i);
  if (!match) return '';
  try { return decodeURIComponent(match[1]).toLowerCase(); }
  catch { return match[1].toLowerCase(); }
}
export async function existingDois(root,excluded=[]) {
  const used=new Set();
  for (const dir of ['data/resources','data/indexes']) {
    for (const file of await readdir(join(root,dir))) {
      if (!/\.json(?:\.gz)?$/.test(file) || (dir==='data/indexes' && excluded.includes(file))) continue;
      const bytes=await readFile(join(root,dir,file));
      const parsed=JSON.parse(file.endsWith('.gz') ? gunzipSync(bytes) : bytes);
      for (const row of Array.isArray(parsed) ? parsed : [parsed]) {
        const key=doiKey(row.url);
        if (key) used.add(key);
      }
    }
  }
  return used;
}

// Spread the topic filter across subfields instead of selecting one large topic.
export function selectWorkTopics(rows, limit=30) {
  const groups=new Map();
  for (const row of [...rows].sort((a,b)=>b.openAlexSource.worksCount-a.openAlexSource.worksCount ||
      a.openAlexSource.id.localeCompare(b.openAlexSource.id))) {
    const {id,subfield}=row.openAlexSource;
    if (!/^T\d+$/.test(id)) continue;
    if (!groups.has(subfield)) groups.set(subfield,[]);
    groups.get(subfield).push(id);
  }
  const result=[];
  for (let i=0;result.length<limit && [...groups.values()].some(g=>g.length>i);i++)
    for (const group of groups.values()) if (group[i] && result.length<limit) result.push(group[i]);
  return result;
}

export function openAlexWork(item,domain) {
  const id=String(item?.id || '').match(/^https:\/\/openalex\.org\/(W\d+)$/)?.[1];
  const doi=String(item?.doi || '').replace(/^https:\/\/doi\.org\//i,'').toLowerCase();
  const title=String(item?.display_name || '').replace(/\s+/g,' ').trim();
  const topic=String(item?.primary_topic?.id || '').match(/^https:\/\/openalex\.org\/(T\d+)$/)?.[1];
  if (!id || !/^10\.\d{4,9}\/\S+$/.test(doi) || !title || !topic || !domain ||
      item.type!=='article' || item.is_retracted!==false ||
      /^(retraction|withdrawal|correction|erratum|corrigendum)\b/i.test(title)) return null;
  const url='https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/');
  const hash=createHash('sha256').update(doi).digest('hex').slice(0,20);
  const year=Number.isInteger(item.publication_year) ? item.publication_year : null;
  return {id:'oawork-'+domain+'-'+hash,name:title.slice(0,500),type:'paper',domain,virtual:true,
    pack:'oawork-'+domain,summary:('OpenAlex article'+(year ? ' · '+year : '')+' · '+doi).slice(0,240),
    url,source:'https://api.openalex.org/works/'+id,tags:[domain,'research','doi'],pricing:'unknown',reviewedAt:null,
    openAlexWorkSource:{id,doi,topic,year,openAccess:item.open_access?.is_oa===true}};
}
