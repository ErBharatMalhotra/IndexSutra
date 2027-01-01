export const PLANETARY_SEARCH = 'https://planetarynames.wr.usgs.gov/SearchResults';

function plain(html) {
  const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'"};
  return html.replace(/<[^>]*>/g, '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (all, key) => {
    if (key[0] !== '#') return entities[key.toLowerCase()] ?? all;
    const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  }).trim().replace(/\s+/g,' ');
}

export function planetaryNames(html) {
  const body = html.match(/<tbody\s+id="results_body">([\s\S]*?)<\/tbody>/i)?.[1];
  if (!body) throw Error('Planetary results table missing');
  const records = [];
  for (const row of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = new Map();
    for (const cell of row[1].matchAll(/<td\s+class="([^"]+)"[^>]*>([\s\S]*?)<\/td>/gi)) {
      const key = cell[1].split(/\s+/)[0];
      if (!cells.has(key)) cells.set(key, plain(cell[2]));
    }
    const id = Number(cells.get('featureIDColumn')), name = cells.get('featureNameColumn');
    const target = cells.get('targetColumn'), featureType = cells.get('featureTypeColumn');
    if (cells.get('approvalStatusColumn') !== 'Approved') continue;
    if (!Number.isSafeInteger(id) || id < 1 || !name || !target || !featureType) throw Error('Invalid planetary feature');
    records.push({
      id:'planetary-feature-' + id, pack:'planetary-names', name:name.slice(0,200),
      type:'reference', domain:'astronomy', virtual:true,
      summary:(target + ' · ' + featureType + ' · IAU-approved planetary feature').slice(0,240),
      url:'https://planetarynames.wr.usgs.gov/Feature/' + id,
      source:'https://planetarynames.wr.usgs.gov/',
      tags:['astronomy','planetary-names','iau'], pricing:'unknown',
      planetaryNameSource:{id,target,featureType,status:'Approved'}
    });
  }
  if (new Set(records.map(r=>r.id)).size !== records.length) throw Error('Duplicate planetary feature');
  return records.sort((a,b)=>a.id.localeCompare(b.id));
}
