export function airportRecord(fields, countries) {
  const {id,ident,type,name,latitude_deg,longitude_deg,elevation_ft,continent,iso_country,
    iso_region,municipality,scheduled_service,icao_code,iata_code} = fields;
  const latitude=Number(latitude_deg), longitude=Number(longitude_deg);
  if (!/^\d+$/.test(id || '') || !/^[a-z0-9-]+$/i.test(ident || '') ||
      !['small_airport','medium_airport','large_airport','heliport','seaplane_base','balloonport','closed'].includes(type) ||
      !['AF','AN','AS','EU','NA','OC','SA'].includes(continent) || !name?.trim() ||
      !latitude_deg || !longitude_deg || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude)>90 || Math.abs(longitude)>180) return null;
  const code=continent.toLowerCase(), country=countries.get(iso_country) || iso_country;
  const elevation=Number(elevation_ft);
  const url='https://ourairports.com/airports/'+encodeURIComponent(ident)+'/';
  return {id:'ourairports-'+code+'-'+id,name:name.trim().slice(0,500),type:'reference',
    domain:'transport',virtual:true,pack:'ourairports-'+code,
    summary:[type.replaceAll('_',' '),municipality,country].filter(Boolean).join(' · ').slice(0,240),
    url,source:'https://ourairports.com/data/',
    tags:['transport','aviation','airport',type.replaceAll('_','-'),...(iso_country ? ['country-'+iso_country.toLowerCase()] : [])],
    aliases:[...new Set([ident,icao_code,iata_code].filter(Boolean))],pricing:'unknown',reviewedAt:null,
    airportSource:{id,ident,type,latitude,longitude,elevationFt:elevation_ft && Number.isFinite(elevation) ? elevation : null,
      continent,country,countryCode:iso_country,region:iso_region,municipality,scheduledService:scheduled_service==='yes',
      icao:icao_code || null,iata:iata_code || null}};
}
