import { createHash } from 'node:crypto';

export function exoplanetRecord(row) {
  const name = String(row.pl_name || '').trim();
  const host = String(row.hostname || '').trim();
  if (!name || name.length > 160 || !host) return null;
  const key = createHash('sha256').update(name).digest('hex').slice(0, 16);
  const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
  const method = String(row.discoverymethod || '').trim().slice(0, 80);
  return {
    id: 'nasa-exoplanet-' + key, name, type:'reference', domain:'astronomy', virtual:true,
    summary: ('NASA Exoplanet Archive confirmed planet · ' + host + (method ? ' · ' + method : '')).slice(0,240),
    url: 'https://exoplanetarchive.ipac.caltech.edu/overview/' + encodeURIComponent(name),
    source:'https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html',
    tags:['astronomy','exoplanets','nasa', ...(method ? ['discovery-' + method.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')] : [])],
    aliases: host === name ? [] : [host], pricing:'unknown', reviewedAt:null,
    exoplanetSource:{host,method,discoveryYear:number(row.disc_year),orbitalPeriodDays:number(row.pl_orbper),
      radiusEarth:number(row.pl_rade),massEarth:number(row.pl_bmasse),distanceParsecs:number(row.sy_dist)}
  };
}
