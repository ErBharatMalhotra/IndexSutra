export function geoNamesRecord(line, countries) {
  const f=line.split('\t');
  if (f.length !== 19 || !/^\d+$/.test(f[0]) || f[6] !== 'P' || !f[1].trim()) return null;
  const lat=Number(f[4]), lon=Number(f[5]);
  if (!f[4] || !f[5] || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180) return null;
  const countryCode=f[8], country=countries.get(countryCode) || countryCode;
  const population=Number(f[14]) || 0;
  const aliases=[...new Set([f[2],...f[3].split(',')].map(s => s.trim()).filter(s => s && s !== f[1] && s.length <= 100))].slice(0,8);
  const url='https://www.geonames.org/' + f[0] + '/';
  return {id:'geonames-' + f[0],type:'reference',domain:'geography',name:f[1].slice(0,500),
    summary:('GeoNames populated place' + (country ? ' · ' + country : '') + ' · ' + f[7]).slice(0,240),
    url,source:'https://www.geonames.org/export/',tags:['geography','geonames',...(countryCode ? ['country-' + countryCode.toLowerCase()] : [])],
    aliases,pricing:'unknown',reviewedAt:null,geoNamesSource:{id:f[0],countryCode,country,latitude:lat,longitude:lon,
      featureCode:f[7],population,modified:f[18]}};
}
