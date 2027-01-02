import {createHash} from 'node:crypto';
export function languageSubtags(text){
 const rows=[];
 for(const block of text.split(/^%%\s*$/m)){
  const fields={};let key;
  for(const line of block.split(/\r?\n/)){
   const match=line.match(/^([A-Za-z-]+):\s*(.*)$/);
   if(match){key=match[1];(fields[key] ||= []).push(match[2]);}
   else if(/^\s+\S/.test(line) && key)fields[key][fields[key].length-1]+=' '+line.trim();
  }
  const type=fields.Type?.[0],code=fields.Subtag?.[0] || fields.Tag?.[0],name=fields.Description?.[0];
  if(!['language','extlang','script','region','variant','grandfathered','redundant'].includes(type) ||
    !code || !/^[a-z0-9.-]+$/i.test(code) || !name)continue;
  const keyId=createHash('sha256').update(type+':'+code.toLowerCase()).digest('hex').slice(0,24);
  const pack='iana-language-'+type;
  const url=new URL('https://www.iana.org/assignments/language-subtag-registry');
  url.searchParams.set('type',type);url.searchParams.set('subtag',code);
  rows.push({id:pack+'-'+keyId,pack,name:name+' · '+code,type:'reference',domain:'languages',virtual:true,
   summary:('IANA BCP 47 '+type+' · '+code+(fields.Deprecated?' · Deprecated':'')).slice(0,240),
   url:url.href,source:'https://www.iana.org/assignments/language-subtag-registry',
   tags:['iana','bcp-47','language'],pricing:'unknown',
   ianaLanguageSource:{type,code,descriptions:fields.Description,deprecated:fields.Deprecated?.[0] || null,
    preferred:fields['Preferred-Value']?.[0] || null}});
 }
 return rows;
}
