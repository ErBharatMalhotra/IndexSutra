const domains={'11':'business','13':'finance','15':'development','17':'engineering','19':'science',
 '21':'health','23':'law','25':'education','27':'arts','29':'health','31':'health','33':'government',
 '35':'food','37':'environment','39':'lifestyle','41':'business','43':'productivity','45':'agriculture',
 '47':'engineering','49':'infrastructure','51':'engineering','53':'transport'};
export function onetRecord(kind,row,version){
 const code=String(row.onetsoc_code || ''),title=String(row.title || '').trim();
 if(!/^\d{2}-\d{4}\.\d{2}$/.test(code) || !title || !/^\d+\.\d+$/.test(version))return null;
 const domain=domains[code.slice(0,2)],task=kind==='task',taskId=String(row.task_id || '');
 if(!domain || !['occupation','task'].includes(kind) || task && !/^\d+$/.test(taskId))return null;
 const description=String(task?row.task:row.description || '').trim();
 if(!description || /\b(weapons?|firearms?|ammunition|explosives?|missiles?|rifles?|guns?)\b/i.test(title+' '+description))return null;
 const id='onet-'+domain+'-'+(task?'task-'+taskId:'occupation-'+code.replace('.','-'));
 const url=task?'https://www.onetonline.org/link/summary/'+code:'https://www.onetonline.org/link/summary/'+code;
 return {id,pack:'onet-'+domain,name:(task?title+' · Task '+taskId:title).slice(0,500),
  type:'reference',domain,virtual:true,summary:description.slice(0,240),url:task?url+'?task='+taskId:url,
  source:'https://www.onetcenter.org/database.html',tags:[domain,'onet','occupation',kind],pricing:'unknown',
  onetSource:{code,kind,taskId:task?taskId:null,version,license:'CC BY 4.0'}};
}
