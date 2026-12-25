export function earthquakeRecord(feature) {
  const id=String(feature.id || ''), p=feature.properties || {}, coords=feature.geometry?.coordinates;
  if (!/^[a-z0-9]+$/.test(id) || p.type !== 'earthquake' || !Array.isArray(coords) ||
      !Number.isFinite(p.time) || !Number.isFinite(p.mag) || !Number.isFinite(coords[0]) ||
      !Number.isFinite(coords[1]) || Math.abs(coords[0])>180 || Math.abs(coords[1])>90) return null;
  const date=new Date(p.time);
  if (Number.isNaN(date.getTime())) return null;
  const year=date.getUTCFullYear(), place=String(p.place || 'Location not named').slice(0,180);
  return {
    id:'usgs-earthquake-' + year + '-' + id,name:'M ' + p.mag + ' · ' + place,
    type:'reference',domain:'geology',virtual:true,pack:'usgs-' + year,
    summary:('USGS earthquake catalog · ' + date.toISOString().slice(0,10) + ' · ' + place).slice(0,240),
    url:'https://earthquake.usgs.gov/earthquakes/eventpage/' + id,
    source:'https://earthquake.usgs.gov/fdsnws/event/1/',
    tags:['geology','earthquakes','usgs','year-' + year],pricing:'unknown',reviewedAt:null,
    usgsSource:{id,time:date.toISOString(),magnitude:p.mag,magnitudeType:String(p.magType || ''),
      longitude:coords[0],latitude:coords[1],depthKm:Number.isFinite(coords[2]) ? coords[2] : null,
      network:String(p.net || ''),status:String(p.status || '')}
  };
}
