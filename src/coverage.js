import { DOMAINS, domainOf } from './catalog.js';
import { sourceKind } from './provenance.js';
export function coverage(entries) {
  const empty = () => ({resources:0,curated:0,wikidata:0,researchPapers:0,dataciteDatasets:0,gutenbergBooks:0,worldBankIndicators:0,censusDatasets:0,repositoryEntries:0,publicRepositories:0,notArchivedRepositories:0,
    openLibraryWorks:0,euDataDatasets:0,federalRegisterDocuments:0,metObjects:0,foodDataRecords:0,glottologLanguages:0,worldBankProjects:0,geoNamesPlaces:0,ghcnStations:0,exoplanets:0,gbifSpecies:0,usgsEarthquakes:0,rfcDocuments:0,rorOrganizations:0,reachableLinks:0,linkChecked:0,productPricingReviewed:0,byType:{},bySource:{}});
  const total = empty(), domains = Object.fromEntries(Object.keys(DOMAINS).map(d => [d,empty()]));
  const repos = new Map();
  for (const entry of entries) {
    const source = sourceKind(entry);
    for (const counts of [total,domains[domainOf(entry)]]) {
      counts.resources++;
      if (source==='gomodules') counts.goModules=(counts.goModules || 0)+1;
      if (source==='members') counts.crossrefMembers=(counts.crossrefMembers || 0)+1;
      if (source==='funders') counts.researchFunders=(counts.researchFunders || 0)+1;
      if (source==='crates') counts.rustCrates=(counts.rustCrates || 0)+1;
      if (source==='wikidataentities') counts.wikidataEntities=(counts.wikidataEntities || 0)+1;
      if (source==='wikimediapages') counts.wikimediaPages=(counts.wikimediaPages || 0)+1;
      if (source==='fdroid') counts.fdroidApps=(counts.fdroidApps || 0)+1;
      if (source==='eia') counts.eiaSeries=(counts.eiaSeries || 0)+1;
      if (source==='uscode') counts.usCodeSections=(counts.usCodeSections || 0)+1;
      if (source==='musicbrainz') counts.musicBrainzArtists=(counts.musicBrainzArtists || 0)+1;
      if (source==='cran') counts.cranPackages=(counts.cranPackages || 0)+1;
      if (source==='unescoheritage') counts.unescoHeritageSites=(counts.unescoHeritageSites || 0)+1;
      if (source==='crossreflicensed') counts.crossrefLicensedArticles=(counts.crossrefLicensedArticles || 0)+1;
      if (source==='godotassets') counts.godotAssets=(counts.godotAssets || 0)+1;
      if (source==='ukdata') counts.ukDatasets=(counts.ukDatasets || 0)+1;
      if (source==='nvd') counts.nvdVulnerabilities=(counts.nvdVulnerabilities || 0)+1;
      if (source==='ourairports') counts.airports=(counts.airports || 0)+1;
      if (source==='mesh') counts.meshTerms=(counts.meshTerms || 0)+1;
      if (source==='uniprot') counts.reviewedProteins=(counts.reviewedProteins || 0)+1;
      if (source==='canada') counts.canadaDatasets=(counts.canadaDatasets || 0)+1;
      if (source==='clinicaltrials') counts.clinicalTrials=(counts.clinicalTrials || 0)+1;
      counts.byType[entry.type] = (counts.byType[entry.type] || 0) + 1;
      counts.bySource[source] = (counts.bySource[source] || 0) + 1;
      if (entry.curatedSource) counts.curated++;
      if (source==='wikidata') counts.wikidata++;
      if (source==='crossref') counts.researchPapers++;
      if (source==='datacite') counts.dataciteDatasets++;
      if (source==='gutenberg') counts.gutenbergBooks++;
      if (source==='worldbank') counts.worldBankIndicators++;
      if (source==='worldbankcatalog') counts.worldBankCatalogIndicators=(counts.worldBankCatalogIndicators || 0)+1;
      if (source==='homebrew') counts.homebrewPackages=(counts.homebrewPackages || 0)+1;
      if (source==='mozillaaddons') counts.mozillaExtensions=(counts.mozillaExtensions || 0)+1;
      if (source==='openalexworks') counts.openAlexArticles=(counts.openAlexArticles || 0)+1;
      if (source==='openalexjournals') counts.openAlexJournals=(counts.openAlexJournals || 0)+1;
      if (source==='census') counts.censusDatasets++;
      if (source==='openlibrary') counts.openLibraryWorks++;
      if (source==='eudata') counts.euDataDatasets++;
      if (source==='federalregister') counts.federalRegisterDocuments++;
      if (source==='met') counts.metObjects++;
      if (source==='fooddata') counts.foodDataRecords++;
      if (source==='glottolog') counts.glottologLanguages++;
      if (source==='worldbankprojects') counts.worldBankProjects++;
      if (source==='geonames') counts.geoNamesPlaces++;
      if (source==='ghcn') counts.ghcnStations++;
      if (source==='exoplanets') counts.exoplanets++;
      if (source==='gbif') counts.gbifSpecies++;
      if (source==='usgs') counts.usgsEarthquakes++;
      if (source==='rfc') counts.rfcDocuments++;
      if (source==='ror') counts.rorOrganizations++;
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
