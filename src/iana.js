import {createHash} from 'node:crypto';
export function csvRows(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){
   if(quoted && text[i+1]==='"'){field+='"';i++;}
   else quoted=!quoted;
  }else if(!quoted && c===','){row.push(field);field='';}
  else if(!quoted && (c==='\n'||c==='\r')){
   if(c==='\r' && text[i+1]==='\n')i++;
   row.push(field);if(row.some(Boolean))rows.push(row);row=[];field='';
  }else field+=c;
 }
 if(quoted)throw Error('Unterminated CSV field');
 if(field || row.length){row.push(field);rows.push(row);}
 return rows;
}
export function mediaTypeRecord(template){
 if(typeof template!=='string' || !/^(application|audio|font|image|message|model|multipart|text|video)\/[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*$/.test(template))return null;
 const category=template.split('/')[0],domain=['audio','image','video'].includes(category)?'media':'development';
 const key=createHash('sha256').update(template.toLowerCase()).digest('hex');
 const pack='iana-media-'+domain;
 return {id:pack+'-'+key.slice(0,24),pack,name:template,type:'reference',domain,virtual:true,
  summary:'IANA registered media type',url:'https://www.iana.org/assignments/media-types/'+template,
  source:'https://www.iana.org/assignments/media-types/',tags:['iana','mime','media-type'],pricing:'unknown',
  ianaSource:{registry:'media-types',template}};
}
