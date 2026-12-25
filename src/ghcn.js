export function ghcnStation(line, inventory) {
  const id = line.slice(0,11).trim(), name = line.slice(41,71).trim();
  const latitude = Number(line.slice(12,20).trim()), longitude = Number(line.slice(21,30).trim());
  const elevationText = line.slice(31,37).trim(), elevation = Number(elevationText);
  if (!/^[A-Z0-9]{11}$/.test(id) || !name || !line.slice(12,20).trim() ||
      !line.slice(21,30).trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude)>90 || Math.abs(longitude)>180 || !inventory) return null;
  return {
    id:'noaa-ghcn-' + id.toLowerCase(), name:name + ' (' + id + ')', type:'reference',
    domain:'environment', virtual:true,
    summary:'NOAA GHCN-Daily climate station · ' + id + ' · Inventory years ' + inventory.first + '–' + inventory.last,
    url:'https://www.ncei.noaa.gov/cdo-web/datasets/GHCND/stations/GHCND:' + id + '/detail',
    source:'https://www.ncei.noaa.gov/pub/data/ghcn/daily/readme.txt',
    tags:['climate','weather','noaa','ghcn-daily'], pricing:'unknown', reviewedAt:null,
    ghcnSource:{id,latitude,longitude,elevationMeters:elevationText && Number.isFinite(elevation) && elevation !== -999.9 ? elevation : null,
      state:line.slice(38,40).trim(),firstYear:inventory.first,lastYear:inventory.last,
      elements:[...inventory.elements].sort()}
  };
}
export function ghcnInventory(text) {
  const stations = new Map();
  for (const line of text.split(/\r?\n/)) {
    const id=line.slice(0,11), element=line.slice(31,35), first=Number(line.slice(36,40)), last=Number(line.slice(41,45));
    if (!/^[A-Z0-9]{11}$/.test(id) || !/^[A-Z0-9]{4}$/.test(element) ||
        !Number.isInteger(first) || !Number.isInteger(last) || first<1600 || last<first || last>2200) continue;
    if (!stations.has(id)) stations.set(id,{first,last,elements:new Set()});
    const station=stations.get(id);
    station.first=Math.min(station.first,first); station.last=Math.max(station.last,last); station.elements.add(element);
  }
  return stations;
}
