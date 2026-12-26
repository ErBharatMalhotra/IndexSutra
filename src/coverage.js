import { DOMAINS, domainOf } from './catalog.js';
import { sourceKind } from './provenance.js';
export function coverage(entries) {
  const empty = () => ({resources:0,curated:0,wikidata:0,researchPapers:0,dataciteDatasets:0,gutenbergBooks:0,worldBankIndicators:0,censusDatasets:0,repositoryEntries:0,publicRepositories:0,notArchivedRepositories:0,
    openLibraryWorks:0,euDataDatasets:0,federalRegisterDocuments:0,metObjects:0,foodDataRecords:0,glottologLanguages:0,worldBankProjects:0,geoNamesPlaces:0,ghcnStations:0,exoplanets:0,gbifSpecies:0,usgsEarthquakes:0,rfcDocuments:0,rorOrganizations:0,reachableLinks:0,linkChecked:0,productPricingReviewed:0,byType:{},bySource:{}});
  const total = empty(), domains = Object.fromEntries(Object.keys(DOMAINS).map(d => [d,empty()]));
  const repos = new Map();
  for (const entry of entries) {
    for (const counts of [total,domains[domainOf(entry)]]) {
      counts.resources++;
      if (entry.ukDataSource) counts.ukDatasets=(counts.ukDatasets || 0)+1;
      if (entry.nvdSource) counts.nvdVulnerabilities=(counts.nvdVulnerabilities || 0)+1;
      if (entry.airportSource) counts.airports=(counts.airports || 0)+1;
      if (entry.meshSource) counts.meshTerms=(counts.meshTerms || 0)+1;
      if (entry.canadaSource) counts.canadaDatasets=(counts.canadaDatasets || 0)+1;
      if (entry.clinicalTrialSource) counts.clinicalTrials=(counts.clinicalTrials || 0)+1;
      counts.byType[entry.type] = (counts.byType[entry.type] || 0) + 1;
      const source = sourceKind(entry);
      counts.bySource[source] = (counts.bySource[source] || 0) + 1;
      if (entry.curatedSource) counts.curated++;
      if (entry.wikidataSource) counts.wikidata++;
      if (entry.crossrefSource) counts.researchPapers++;
      if (entry.dataciteSource) counts.dataciteDatasets++;
      if (entry.gutenbergSource) counts.gutenbergBooks++;
      if (entry.worldBankSource) counts.worldBankIndicators++;
      if (entry.censusSource) counts.censusDatasets++;
      if (entry.openLibrarySource) counts.openLibraryWorks++;
      if (entry.euDataSource) counts.euDataDatasets++;
      if (entry.federalRegisterSource) counts.federalRegisterDocuments++;
      if (entry.metSource) counts.metObjects++;
      if (entry.foodDataSource) counts.foodDataRecords++;
      if (entry.glottologSource) counts.glottologLanguages++;
      if (entry.worldBankProjectSource) counts.worldBankProjects++;
      if (entry.geoNamesSource) counts.geoNamesPlaces++;
      if (entry.ghcnSource) counts.ghcnStations++;
      if (entry.exoplanetSource) counts.exoplanets++;
      if (entry.gbifSource) counts.gbifSpecies++;
      if (entry.usgsSource) counts.usgsEarthquakes++;
      if (entry.rfcSource) counts.rfcDocuments++;
      if (entry.rorSource) counts.rorOrganizations++;
      if (entry.repositoryHealth?.status === 'public') {
        counts.repositoryEntries++;
        if (!repos.has(counts)) repos.set(counts,{public:new Set(),active:new Set()});
        const sets = repos.get(counts), key = (entry.repositoryHealth.canonical || entry.url).toLowerCase();
        sets.public.add(key);
        if (!entry.repositoryHealth.archived) sets.active.add(key);
        counts.publicRepositories = sets.public.size;
        counts.notArchivedRepositories = sets.active.size;
      }
      if (entry.linkHealth) counts.linkChecked++;
      if (entry.linkHealth?.status >= 200 && entry.linkHealth.status < 300) counts.reachableLinks++;
      if (entry.pricingEvidence?.scope === 'product') counts.productPricingReviewed++;
    }
  }
  return {version:1,total,domains};
}
