import { DOMAINS } from './catalog.js';
export const FEDERAL_AGENCIES = {
  'agriculture-department':'agriculture','education-department':'education','energy-department':'energy',
  'environmental-protection-agency':'environment','food-and-drug-administration':'health',
  'treasury-department':'finance','transportation-department':'transport','justice-department':'law',
  'national-aeronautics-and-space-administration':'science','national-science-foundation':'science',
  'national-institute-of-standards-and-technology':'security','labor-department':'business',
  'federal-trade-commission':'business','national-archives-and-records-administration':'history',
  'small-business-administration':'business'
};
export function federalRegisterRecord(doc, agency) {
  const domain = FEDERAL_AGENCIES[agency];
  const number = String(doc.document_number || '');
  const title = String(doc.title || '').replace(/\s+/g,' ').trim();
  const date = String(doc.publication_date || '');
  const url = String(doc.html_url || '');
  if (!domain || !Object.hasOwn(DOMAINS,domain) || !/^\d{4}-\d+$/.test(number) || !title ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !url.startsWith('https://www.federalregister.gov/documents/') ||
      !['Rule','Proposed Rule'].includes(doc.type)) return null;
  const pdf = /^https:\/\/www\.govinfo\.gov\/content\/pkg\/FR-[\d-]+\/pdf\/[\d-]+\.pdf$/.test(doc.pdf_url || '') ? doc.pdf_url : null;
  return {
    id:'federal-register-' + number,type:'reference',domain,name:title.slice(0,500),
    summary:'U.S. Federal Register · ' + doc.type + ' · Published ' + date,
    url,source:url,tags:[domain,'federal-register','regulation'],pricing:'unknown',reviewedAt:null,
    federalRegisterSource:{number,agency,publicationDate:date,documentType:doc.type,officialPdf:pdf}
  };
}
