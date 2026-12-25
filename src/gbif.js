export const BACKBONE = 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c';
export function gbifSpecies(row) {
  const key=String(row.key || ''), name=String(row.scientificName || '').trim();
  if (!/^\d+$/.test(key) || !name || row.datasetKey !== BACKBONE ||
      row.rank !== 'SPECIES' || row.taxonomicStatus !== 'ACCEPTED') return null;
  const kingdom=String(row.kingdom || ''), canonical=String(row.canonicalName || '').trim();
  return {
    id:'gbif-species-' + key, name:name.slice(0,500), type:'reference',domain:'biology',virtual:true,
    summary:('GBIF Backbone Taxonomy · Accepted species' + (kingdom ? ' · ' + kingdom : '')).slice(0,240),
    url:'https://www.gbif.org/species/' + key,source:'https://www.gbif.org/dataset/' + BACKBONE,
    tags:['biology','biodiversity','taxonomy','gbif', ...(kingdom ? ['kingdom-' + kingdom.toLowerCase().replace(/[^a-z0-9]+/g,'-')] : [])],
    aliases:canonical && canonical !== name ? [canonical] : [],pricing:'unknown',reviewedAt:null,
    gbifSource:{key,kingdom,canonicalName:canonical,family:String(row.family || ''),genus:String(row.genus || ''),dataset:BACKBONE}
  };
}
