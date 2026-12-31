import {createHash} from 'node:crypto';
export const MIT_OCW_API='https://api.learn.mit.edu/api/v1/courses/?platform=ocw';
const topicDomains={
 'Astronomy':'astronomy','Biology':'biology','Medicine':'health','Health':'health',
 'Earth Science':'geology','Earth Sciences':'geology','Environmental Science':'environment',
 'Energy':'energy','Computer Science':'development','Data Science':'data','Economics':'finance',
 'Business':'business','History':'history','Political Science':'government','Law':'law',
 'Architecture':'design','Engineering':'engineering','Physics':'science','Chemistry':'science',
 'Mathematics':'education','Literature':'reading','Linguistics':'languages'
};
export function mitCourse(item){
 if(!Number.isSafeInteger(item?.id) || item.platform?.code!=='ocw' || !item.published ||
    typeof item.title!=='string' || !item.title.trim())return null;
 let url;try{url=new URL(item.url);}catch{return null;}
 if(url.protocol!=='https:' || url.hostname!=='ocw.mit.edu' || !url.pathname.startsWith('/courses/'))return null;
 const topics=Array.isArray(item.ocw_topics)?item.ocw_topics.filter(t=>typeof t==='string').slice(0,30):[];
 const domain=Object.entries(topicDomains).find(([topic])=>topics.includes(topic))?.[1] || 'education';
 const pack='mit-ocw-'+domain, id=pack+'-'+item.id;
 return {id,pack,name:item.title.trim().slice(0,200),type:'course',domain,virtual:true,
  summary:('MIT OpenCourseWare · '+topics.join(', ')).slice(0,240),url:url.href,
  source:'https://api.learn.mit.edu/api/v1/courses/'+item.id+'/',
  tags:['mit','open-courseware','course'],pricing:item.free===true?'free':'unknown',
  mitOcwSource:{id:item.id,topics,features:Array.isArray(item.course_feature)?item.course_feature.filter(x=>typeof x==='string'):[],
   creativeCommonsFlag:item.license_cc===true,modified:item.last_modified || null}};
}
