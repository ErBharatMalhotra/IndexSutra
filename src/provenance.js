export const SOURCES = {
  gutenberg:'Project Gutenberg', crossref:'Crossref', datacite:'DataCite',
  worldbank:'World Bank', wikidata:'Wikidata', curated:'Curated lists', community:'Other submissions'
};
export function sourceKind(entry) {
  if (entry.gutenbergSource) return 'gutenberg';
  if (entry.crossrefSource) return 'crossref';
  if (entry.dataciteSource) return 'datacite';
  if (entry.worldBankSource) return 'worldbank';
  if (entry.wikidataSource) return 'wikidata';
  if (entry.curatedSource) return 'curated';
  return 'community';
}
