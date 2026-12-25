export function clinicalTrial(study) {
  const p=study?.protocolSection, id=p?.identificationModule?.nctId;
  const title=String(p?.identificationModule?.briefTitle || '').replace(/\s+/g,' ').trim();
  if (!/^NCT\d{8}$/.test(id || '') || !title) return null;
  const status=String(p.statusModule?.overallStatus || 'UNKNOWN');
  const studyType=String(p.designModule?.studyType || 'UNKNOWN');
  const conditions=[...new Set((p.conditionsModule?.conditions || []).filter(c => typeof c === 'string' && c.trim()))].slice(0,8);
  const start=String(p.statusModule?.startDateStruct?.date || '');
  const bucket=id.slice(3,6);
  const slug=s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const url='https://clinicaltrials.gov/study/' + id;
  return {id:'ctgov-' + bucket + '-nct-' + id.slice(3),name:title.slice(0,500),type:'reference',
    domain:'health',virtual:true,pack:'ctgov-' + bucket,
    summary:('ClinicalTrials.gov registration · ' + studyType + ' · ' + status).slice(0,240),
    url,source:url,tags:['health','clinical-trial','ctgov','status-' + slug(status),'type-' + slug(studyType)],
    aliases:[id,...conditions],pricing:'unknown',reviewedAt:null,
    clinicalTrialSource:{id,status,studyType,conditions,start}};
}
