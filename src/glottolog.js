export function glottologRecord(row, names, revision) {
  const code=String(row.Glottocode || ''), name=String(row.Name || '').trim();
  if (row.Level !== 'language' || !/^[a-z0-9]{4}\d{4}$/.test(code) || !name ||
      !/^[a-f0-9]{40}$/.test(revision)) return null;
  const iso=/^[a-z]{3}$/.test(row.ISO639P3code || '') ? row.ISO639P3code : '';
  const family=names.get(row.Family_ID) || '';
  const countries=String(row.Countries || '').split(';').filter(c => /^[A-Z]{2}$/.test(c));
  const url='https://glottolog.org/resource/languoid/id/' + code;
  return {id:'glottolog-' + code,type:'reference',domain:'languages',name:name.slice(0,500),
    summary:('Glottolog language catalog' + (iso ? ' · ISO 639-3 ' + iso : '') +
      (family ? ' · Family: ' + family : '') + (countries.length ? ' · ' + countries.join(', ') : '')).slice(0,240),
    url,source:'https://github.com/glottolog/glottolog-cldf/blob/' + revision + '/cldf/languages.csv',
    tags:['languages','glottolog',...(iso ? ['iso-' + iso] : [])],pricing:'unknown',reviewedAt:null,
    glottologSource:{code,iso,family,countries,revision,license:'CC BY 4.0'}};
}
