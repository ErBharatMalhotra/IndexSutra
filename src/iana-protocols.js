import {createHash} from 'node:crypto';
export const registries=[
 ['http-status-codes/http-status-codes-1.csv','Value','Description','development'],
 ['dns-parameters/dns-parameters-4.csv','TYPE','Meaning','infrastructure'],
 ['uri-schemes/uri-schemes-1.csv','URI Scheme','Description','development'],
 ['link-relations/link-relations-1.csv','Relation Name','Description','development'],
 ['character-sets/character-sets-1.csv','Name','Source','development']
];
export function protocolRecord(reg,row){
 const [path,key,description,domain]=reg,kind=path.split('/')[0],name=String(row[key] || '').trim();
 if(!/^[a-z0-9][a-z0-9._+-]{0,100}$/i.test(name) || /^(reserved|unassigned|private use)$/i.test(name))return null;
 const pack='iana-protocol-'+domain,hash=createHash('sha256').update(kind+':'+name.toLowerCase()).digest('hex').slice(0,24);
 const source='https://www.iana.org/assignments/'+kind+'/';
 return {id:pack+'-'+hash,pack,name:kind+' · '+name,type:'reference',domain,virtual:true,
  summary:String(row[description] || name).replace(/\s+/g,' ').slice(0,240),source,
  url:source+'?entry='+encodeURIComponent(name),tags:['iana','protocol-registry',kind],pricing:'unknown',
  ianaProtocolSource:{kind,name,reference:String(row.Reference || '').slice(0,300),
   status:String(row.Status || '').slice(0,80)}};
}
