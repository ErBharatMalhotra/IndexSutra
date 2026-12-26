const fieldDomains={
  'Agricultural and Biological Sciences':'biology','Environmental Science':'environment',
  Chemistry:'science','Arts and Humanities':'arts','Social Sciences':'general',
  'Earth and Planetary Sciences':'geology','Physics and Astronomy':'science',
  'Business, Management and Accounting':'business','Economics, Econometrics and Finance':'finance',
  Medicine:'health',Dentistry:'health',Psychology:'health',
  'Immunology and Microbiology':'biology','Computer Science':'development',
  'Decision Sciences':'productivity','Health Professions':'health',Nursing:'health',
  Neuroscience:'health','Materials Science':'engineering','Chemical Engineering':'engineering',
  'Biochemistry, Genetics and Molecular Biology':'biology',
  'Pharmacology, Toxicology and Pharmaceutics':'health',Energy:'energy',
  Mathematics:'science',Veterinary:'health',Engineering:'engineering'
};
const subfields={
  'Artificial Intelligence':'ai','Astronomy and Astrophysics':'astronomy','Space and Planetary Science':'astronomy',
  'Agronomy and Crop Science':'agriculture','Horticulture':'agriculture','Forestry':'agriculture',
  'Food Science':'food','Nutrition and Dietetics':'food','Education':'education',
  'Developmental and Educational Psychology':'education','Law':'law','Issues, ethics and legal aspects':'law',
  'Public Administration':'government','Political Science and International Relations':'government',
  'Geography, Planning and Development':'geography','Urban Studies':'geography',
  'Transportation':'transport','Automotive Engineering':'transport',
  'History':'history','History and Philosophy of Science':'history','Archeology':'history',
  'Archeology (arts and humanities)':'history','Language and Linguistics':'languages',
  'Linguistics and Language':'languages','Literature and Literary Theory':'reading',
  'Media Technology':'media','Communication':'media','Tourism, Leisure and Hospitality Management':'travel',
  'Human-Computer Interaction':'design','Computer Graphics and Computer-Aided Design':'design',
  'Software':'development','Information Systems':'data','Health Informatics':'health',
  'Computer Networks and Communications':'infrastructure','Hardware and Architecture':'mobile',
  'Finance':'finance','Accounting':'finance','Management Information Systems':'business',
  'Management Science and Operations Research':'productivity','Strategy and Management':'business',
  'Renewable Energy, Sustainability and the Environment':'energy','Energy Engineering and Power Technology':'energy',
  'Nuclear Energy and Engineering':'energy','Fuel Technology':'energy',
  'Geology':'geology','Geophysics':'geology','Geochemistry and Petrology':'geology',
  'Earth-Surface Processes':'geology','Ecology':'biology','Plant Science':'biology',
  'Ecology, Evolution, Behavior and Systematics':'biology','Animal Science and Zoology':'biology',
  'Visual Arts and Performing Arts':'arts','Music':'arts','Museology':'arts',
  'Orthopedics and Sports Medicine':'health','Pollution':'environment','Water Science and Technology':'environment'
};
const titleRules=[
  [/\b(cybersecurity|cyber security|cryptography|network security|data privacy)\b/i,'security'],
  [/\b(video games?|game design|esports|gaming)\b/i,'gaming'],
  [/\b(sports analytics|athletic performance|sports training)\b/i,'sports']
];
export function openAlexDomain(name, field, subfield) {
  return titleRules.find(([rule]) => rule.test(name))?.[1] || subfields[subfield] || fieldDomains[field];
}
export function openAlexTopic(item, existingDomain) {
  const id=String(item?.id || '').match(/^https:\/\/openalex\.org\/(T\d+)$/)?.[1];
  const name=String(item?.display_name || '').replace(/\s+/g,' ').trim();
  const field=String(item?.field?.display_name || '');
  const subfield=String(item?.subfield?.display_name || '');
  const domain=existingDomain || openAlexDomain(name,field,subfield);
  if (!id || !name || !domain || !field || !subfield ||
      !Number.isSafeInteger(item.works_count) || item.works_count<0) return null;
  const url='https://openalex.org/'+id;
  return {id:'openalex-'+domain+'-'+id.toLowerCase(),name:name.slice(0,500),type:'reference',domain,
    virtual:true,pack:'openalex-'+domain,summary:('OpenAlex research topic · '+subfield).slice(0,240),
    url,source:url,tags:[domain,'research','topic'],pricing:'unknown',reviewedAt:null,
    openAlexSource:{id,field,subfield,worksCount:item.works_count,updated:String(item.updated_date || '').slice(0,10)}};
}
