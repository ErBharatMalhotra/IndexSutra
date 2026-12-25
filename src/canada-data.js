const topics=[
  ['health','health'],['farming','agriculture'],['transport','transport'],
  ['geoscientific_information','geology'],['biota','biology'],['environment','environment'],
  ['oceans','environment'],['inland_waters','environment'],
  ['climatology_meterology_atmosphere','environment'],['economy','finance'],
  ['utilities_communication','infrastructure'],['boundaries','geography'],
  ['planning_cadastre','geography'],['location','geography'],
  ['imagery_base_maps_earth_cover','geography'],['elevation','geography'],
  ['structure','engineering'],['society','lifestyle']
];
const subjectMap={health_and_safety:'health',agriculture:'agriculture',economics_and_industry:'business',
  nature_and_environment:'environment',government_and_politics:'government',
  society_and_culture:'arts',science_and_technology:'science',transport:'transport',
  education_and_training:'education',law:'law',language_and_linguistics:'languages',
  arts_music_literature:'arts',history_and_archaeology:'history',labour:'business',
  information_and_communications:'data',military:'government',persons:'lifestyle'};
const titleRules=[
  [/\b(tourism|tourist|travel destinations)\b/i,'travel'],[/\b(sports|athletics)\b/i,'sports'],
  [/\b(food|nutrition|recipes)\b/i,'food'],[/\b(energy|electricity|renewable power)\b/i,'energy'],
  [/\b(education|school|students|university)\b/i,'education'],
  [/\b(taxation|gross domestic product|government debt)\b/i,'finance'],
  [/\b(music|art galleries|museums)\b/i,'arts']
];
export function canadaDataset(row) {
  const id=String(row?.id || '').toLowerCase();
  const title=String(row?.title || '').replace(/\s+/g,' ').trim();
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id) ||
      !title || row.license_id !== 'ca-ogl-lgo' || row.type !== 'dataset' ||
      row.state !== 'active' || row.private) return null;
  const topic=Array.isArray(row.topic_category) ? row.topic_category : [];
  const subjects=Array.isArray(row.subject) ? row.subject : [];
  const domain=topics.find(([key]) => topic.includes(key))?.[1] ||
    (subjects.includes('health_and_safety') ? 'health' : null) ||
    titleRules.find(([pattern]) => pattern.test(title))?.[1] ||
    subjects.map(s => subjectMap[s]).find(Boolean) || 'general';
  const publisher=String(row.organization?.title || 'Government of Canada').split(' | ')[0].trim().slice(0,200);
  const url='https://open.canada.ca/data/en/dataset/' + id;
  return {id:'canada-' + domain + '-dataset-' + id,name:title.slice(0,500),type:'dataset',
    domain,virtual:true,pack:'canada-' + domain,
    summary:('Canada Open Government Portal · ' + publisher).slice(0,240),
    url,source:url,tags:[...new Set([domain,'canada','open-data'])],pricing:'unknown',reviewedAt:null,
    canadaSource:{id,publisher,topics:topic,subjects,license:'OGL-Canada',
      modified:String(row.metadata_modified || '').slice(0,10)}};
}
