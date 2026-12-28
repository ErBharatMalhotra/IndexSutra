import {createHash} from 'node:crypto';
export function huggingFaceRecord(item,kind) {
 const name=item?.id;
 if(!['models','datasets'].includes(kind) || item?.private!==false || item?.disabled ||
  typeof name!=='string' || !/^(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) ||
  name.includes('..') || !Number.isFinite(item.downloads) || item.downloads<=0) return null;
 const hash=createHash('sha256').update(kind+'/'+name).digest('hex');
 const pack='hf-'+kind+'-'+hash[0], type=kind==='models'?'model':'dataset';
 const tags=Array.isArray(item.tags)?item.tags:[];
 const license=tags.find(t=>typeof t==='string' && /^license:[a-z0-9.-]{1,60}$/i.test(t))?.slice(8) || null;
 const task=typeof item.pipeline_tag==='string'?item.pipeline_tag.slice(0,80):null;
 return {id:pack+'-'+hash.slice(0,24),pack,name,type,domain:'ai',virtual:true,
  summary:('Hugging Face '+type+(task?' · '+task:'')+' · '+name).slice(0,240),
  url:'https://huggingface.co/'+(kind==='datasets'?'datasets/':'')+name,
  source:'https://huggingface.co/api/'+kind,tags:['hugging-face',type],pricing:'unknown',
  huggingFaceSource:{name,kind,license,task,downloads:item.downloads,
   gated: Boolean(item.gated),lastModified:typeof item.lastModified==='string'?item.lastModified:null}};
}
