export const SOURCES = {
  naics:'U.S. Census Bureau · 2022 NAICS',
  onet:'O*NET Database · CC BY 4.0',
  ianaprotocols:'IANA protocol registries',
  ianaservices:'IANA Service Name and Transport Protocol Port Registry',
  ianalanguage:'IANA Language Subtag Registry',
  europepmc:'Europe PMC · open-access articles',
  nistcontrols:'NIST SP 800-53 OSCAL catalog · CC0',
  f1db:'F1DB contributors · CC BY 4.0',
  nycparks:'NYC Parks Properties',nycsports:'NYC Athletic Facilities',
  nga:'National Gallery of Art Open Data',
  nrhp:'U.S. National Register of Historic Places',
  planetarynames:'USGS Gazetteer of Planetary Nomenclature',
  ukbills:'UK Parliament Bills API',
  firebase:'Google Maven Firebase libraries',
  googleandroid:'Google Maven Android libraries',
  androidx:'Google Maven AndroidX artifacts',
  mitocw:'MIT OpenCourseWare via MIT Learn',
  openstax:'OpenStax textbook catalog',
  wordpressthemes:'WordPress.org theme directory',
  obsidian:'Obsidian community plugin directory',
  wordpressplugins:'WordPress.org plugin directory',
  smithsonian:'Smithsonian Open Access metadata',
  googlefonts:'Google Fonts family metadata',
  indiapost:'India Post historical PIN directory',
  homeassistant:'Home Assistant Core integration manifests',
  openvsx:'Open VSX extension registry',
  pypi:'Python Package Index',
  mcpregistry:'Official MCP Registry',
  flathub:'Flathub AppStream catalog',
  agrovoc:'FAO AGROVOC multilingual thesaurus',
  fdcbranded:'USDA FoodData Central branded foods',
  wbcountries:'World Bank country and economy profiles',
  usgsreports:'USGS Publications Warehouse reports',
  izzyondroid:'IzzyOnDroid Android repository',
  jplsmallbodies:'NASA/JPL Small-Body DataBase',
  cleveland:'Cleveland Museum of Art Open Access',
  openfootball:'OpenFootball public-domain datasets',
  npmpackages:'npm registry packages',
  iana:'IANA protocol registries',
  huggingface:'Hugging Face Hub metadata',
  socrata:'Socrata public-domain government datasets',
  gomodules:'Go module proxy index',
  members:'Crossref members',
  funders:'Crossref Open Funder Registry',
  crates:'crates.io registry',
  wikidataentities:'Wikidata classified entities',
  wikimediapages:'Wikimedia project page indexes',
  fdroid:'F-Droid official Android repository',
  eia:'U.S. Energy Information Administration',
  uscode:'United States Code',
  musicbrainz:'MusicBrainz core artist data',
  cran:'CRAN R packages',
  unescoheritage:'UNESCO World Heritage List',
  crossreflicensed:'Crossref licensed articles',
  godotassets:'Godot Asset Library',
  openalexjournals:'OpenAlex journal sources',
  mozillaaddons:'Mozilla Add-ons',
  openalexworks:'OpenAlex scholarly works',
  homebrew:'Homebrew formulae and casks',
  worldbankcatalog:'World Bank indicator catalog',
  uniprot:'UniProtKB/Swiss-Prot',
  mesh:'National Library of Medicine MeSH',
  ourairports:'OurAirports',
  nvd:'NIST National Vulnerability Database',
  apisguru:'APIs.guru OpenAPI directory',
  artic:'Art Institute of Chicago',
  debian:'Debian package archive',
  openlibrarydump:'Open Library works dump',
  doajjournals:'DOAJ journals via OpenAlex',
  openalex:'OpenAlex',
  ukdata:'UK Government Data Catalogue',
  canada:'Canada Open Government Portal',
  clinicaltrials:'ClinicalTrials.gov',
  ror:'Research Organization Registry',
  rfc:'RFC Editor Index', usgs:'USGS Earthquake Catalog', gbif:'GBIF Backbone Taxonomy', ghcn:'NOAA GHCN-Daily', exoplanets:'NASA Exoplanet Archive', gutenberg:'Project Gutenberg', crossref:'Crossref', datacite:'DataCite',
  worldbank:'World Bank', worldbankprojects:'World Bank Projects', census:'U.S. Census Bureau', openlibrary:'Open Library', eudata:'European data portal', federalregister:'Federal Register', met:'Metropolitan Museum of Art', fooddata:'USDA FoodData Central', glottolog:'Glottolog', geonames:'GeoNames', wikidata:'Wikidata', curated:'Curated lists', community:'Other submissions'
};
export function sourceKind(entry) {
  if(entry.naicsSource)return 'naics';
  if(entry.onetSource)return 'onet';
  if(entry.ianaProtocolSource)return 'ianaprotocols';
  if(entry.ianaServiceSource)return 'ianaservices';
  if(entry.ianaLanguageSource)return 'ianalanguage';
  if(entry.europePmcSource)return 'europepmc';
  if(entry.nistControlSource)return 'nistcontrols';
  if(entry.f1dbSource)return 'f1db';
  if(entry.nycParkSource)return 'nycparks';
  if(entry.nycSportSource)return 'nycsports';
  if(entry.ngaSource)return 'nga';
  if(entry.nrhpSource)return 'nrhp';
  if(entry.planetaryNameSource)return 'planetarynames';
  if(entry.ukBillSource)return 'ukbills';
  if(entry.firebaseSource)return 'firebase';
  if(entry.googleAndroidSource)return 'googleandroid';
  if(entry.androidxSource)return 'androidx';
  if(entry.mitOcwSource)return 'mitocw';
  if(entry.openStaxSource)return 'openstax';
  if(entry.wordpressThemeSource)return 'wordpressthemes';
  if(entry.obsidianSource)return 'obsidian';
  if(entry.wordpressSource)return 'wordpressplugins';
  if(entry.smithsonianSource)return 'smithsonian';
  if(entry.googleFontsSource)return 'googlefonts';
  if(entry.indiaPostSource)return 'indiapost';
  if(entry.homeAssistantSource)return 'homeassistant';
  if(entry.openVsxSource)return 'openvsx';
  if(entry.pypiSource)return 'pypi';
  if(entry.mcpRegistrySource)return 'mcpregistry';
  if(entry.flathubSource)return 'flathub';
  if(entry.agrovocSource)return 'agrovoc';
  if(entry.fdcBrandedSource)return 'fdcbranded';
  if(entry.wbCountrySource)return 'wbcountries';
  if (entry.usgsReportSource) return 'usgsreports';
  if (entry.izzySource) return 'izzyondroid';
  if (entry.jplSource) return 'jplsmallbodies';
  if (entry.clevelandSource) return 'cleveland';
  if (entry.openFootballSource) return 'openfootball';
  if (entry.npmSource) return 'npmpackages';
  if (entry.ianaSource) return 'iana';
  if (entry.huggingFaceSource) return 'huggingface';
  if (entry.socrataSource) return 'socrata';
  if (entry.goModuleSource) return 'gomodules';
  if (entry.memberSource) return 'members';
  if (entry.funderSource) return 'funders';
  if (entry.crateSource) return 'crates';
  if (entry.wikidataEntitySource) return 'wikidataentities';
  if (entry.wikiPageSource) return 'wikimediapages';
  if (entry.fdroidSource) return 'fdroid';
  if (entry.eiaSource) return 'eia';
  if (entry.usCodeSource) return 'uscode';
  if (entry.musicbrainzSource) return 'musicbrainz';
  if (entry.cranSource) return 'cran';
  if (entry.unescoHeritageSource) return 'unescoheritage';
  if (entry.crossrefLicenseSource) return 'crossreflicensed';
  if (entry.godotAssetSource) return 'godotassets';
  if (entry.openAlexIndexJournalSource) return 'openalexjournals';
  if (entry.mozillaAddonSource) return 'mozillaaddons';
  if (entry.openAlexWorkSource) return 'openalexworks';
  if (entry.homebrewSource) return 'homebrew';
  if (entry.worldBankCatalogSource) return 'worldbankcatalog';
  if (entry.uniprotSource) return 'uniprot';
  if (entry.meshSource) return 'mesh';
  if (entry.airportSource) return 'ourairports';
  if (entry.nvdSource) return 'nvd';
  if (entry.apisGuruSource) return 'apisguru';
  if (entry.articSource) return 'artic';
  if (entry.debianSource) return 'debian';
  if (entry.openLibraryDumpSource) return 'openlibrarydump';
  if (entry.openAlexJournalSource) return 'doajjournals';
  if (entry.openAlexSource) return 'openalex';
  if (entry.ukDataSource) return 'ukdata';
  if (entry.canadaSource) return 'canada';
  if (entry.clinicalTrialSource) return 'clinicaltrials';
  if (entry.rorSource) return 'ror';
  if (entry.rfcSource) return 'rfc';
  if (entry.usgsSource) return 'usgs';
  if (entry.gbifSource) return 'gbif';
  if (entry.ghcnSource) return 'ghcn';
  if (entry.exoplanetSource) return 'exoplanets';
  if (entry.geoNamesSource) return 'geonames';
  if (entry.worldBankProjectSource) return 'worldbankprojects';
  if (entry.glottologSource) return 'glottolog';
  if (entry.foodDataSource) return 'fooddata';
  if (entry.metSource) return 'met';
  if (entry.federalRegisterSource) return 'federalregister';
  if (entry.euDataSource) return 'eudata';
  if (entry.openLibrarySource) return 'openlibrary';
  if (entry.gutenbergSource) return 'gutenberg';
  if (entry.crossrefSource) return 'crossref';
  if (entry.dataciteSource) return 'datacite';
  if (entry.worldBankSource) return 'worldbank';
  if (entry.censusSource) return 'census';
  if (entry.wikidataSource) return 'wikidata';
  if (entry.curatedSource) return 'curated';
  return 'community';
}
