import { createHash } from 'node:crypto';

export const EU_THEMES = {
  AGRI:'agriculture', ECON:'finance', EDUC:'education', ENER:'energy', ENVI:'environment',
  GOVE:'government', HEAL:'health', INTR:'business', JUST:'law', REGI:'travel',
  SOCI:'lifestyle', TECH:'development', TRAN:'transport'
};
export function euDataRecord(binding, theme) {
  const uri = String(binding.d?.value || '');
  const title = String(binding.title?.value || '').replace(/\s+/g,' ').trim();
  const match = uri.match(/^https?:\/\/data\.europa\.eu\/88u\/dataset\/([a-zA-Z0-9_-]+)$/);
  if (!match || !title || !EU_THEMES[theme]) return null;
  let domain = EU_THEMES[theme];
  if (theme === 'TECH') {
    if (/artificial intelligence|machine learning|\bAI\b/i.test(title)) domain = 'ai';
    else if (/cybersecurity|cyber.security|information security|privacy/i.test(title)) domain = 'security';
    else if (/database|open data|data science/i.test(title)) domain = 'data';
    else if (/engineering/i.test(title)) domain = 'engineering';
  }
  const url = 'https://data.europa.eu/88u/dataset/' + match[1];
  return {
    id:'eudata-' + createHash('sha256').update(match[1]).digest('hex').slice(0,24),
    type:'dataset',domain,name:title.slice(0,500),
    summary:'European data portal dataset metadata · ' + theme + '. Check the publisher for data access and licensing.',
    url,source:url,tags:[domain,'european-data','dataset'],pricing:'unknown',reviewedAt:null,
    euDataSource:{identifier:match[1],theme}
  };
}
