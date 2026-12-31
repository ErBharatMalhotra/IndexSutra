import {createHash} from 'node:crypto';
export const OPENSTAX_API='https://openstax.org/apps/cms/api/books/';
const subjects={Science:'science',Business:'business',Mathematics:'education',Math:'education',
 'Social Sciences':'education','Humanities':'education','Computer Science':'development','Health':'health',
 Medicine:'health',Nursing:'health','College Success':'education',Technology:'engineering',Engineering:'engineering',Economics:'finance'};
const categories={
 Astronomy:'astronomy',Biology:'biology','Anatomy and Physiology':'health',
 'Additive Manufacturing Essentials':'engineering','Business Technologies':'engineering',
 'Business Law and Ethics':'law','Accounting and Finance':'finance',Economics:'finance',
 'Python Programming':'development','Foundations of Computer Science':'development',
 'Principles of Data Science':'data','Information Systems':'data',Statistics:'data','Business Statistics':'data',
 'American Government':'government','Political Science':'government','U.S. History':'history','World History':'history',
 'Maternal-Newborn Nursing':'health','Medical-Surgical Nursing':'health','Nutrition and Pharmacology':'health',
 'Population and Community Health':'health','Psychiatric-Mental Health Nursing':'health',
 'Writing Guide with Handbook':'languages'
};
export function openStaxBook(book){
 const slug=String(book?.slug || '').match(/^books\/([a-z0-9][a-z0-9-]*)$/)?.[1];
 if(!slug || book.book_state!=='live' || typeof book.title!=='string' || !book.title.trim())return null;
 const listed=Array.isArray(book.subjects)?book.subjects.filter(s=>typeof s==='string'):[];
 const topics=Array.isArray(book.subject_categories)?book.subject_categories.filter(s=>typeof s==='string'):[];
 const domain=topics.map(s=>categories[s]).find(Boolean) || listed.map(s=>subjects[s]).find(Boolean) || 'education';
 const hash=createHash('sha256').update(slug).digest('hex').slice(0,16),pack='openstax-'+domain;
 return {id:pack+'-'+hash,pack,name:book.title.trim().slice(0,200),type:'book',domain,virtual:true,
  summary:('OpenStax textbook · '+listed.join(', ')).slice(0,240),url:'https://openstax.org/books/'+slug,
  source:OPENSTAX_API,tags:['openstax','textbook',...listed.map(s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-')).filter(Boolean)],
  pricing:'free',openStaxSource:{slug,subjects:listed,categories:topics,revisionDate:book.last_updated_pdf || null}};
}
