import { createHash } from 'node:crypto';
export function metRecord(row) {
  const id = String(row['Object ID'] || '');
  const title = String(row.Title || row['Object Name'] || '').replace(/\s+/g,' ').trim();
  if (!/^\d+$/.test(id) || !title || String(row['Is Public Domain']).toLowerCase() !== 'true') return null;
  const department = String(row.Department || '').trim().slice(0,120);
  const date = String(row['Object Date'] || '').trim().slice(0,80);
  const artist = String(row['Artist Display Name'] || '').trim().slice(0,120);
  const url = 'https://www.metmuseum.org/art/collection/search/' + id;
  return {id:'met-object-' + id,type:'reference',domain:'arts',name:title.slice(0,500),
    summary:('Metropolitan Museum of Art' + (department ? ' · ' + department : '') +
      (artist ? ' · ' + artist : '') + (date ? ' · ' + date : '')).slice(0,240),
    url,source:url,tags:['arts','museum','metropolitan-museum'],pricing:'unknown',reviewedAt:null,
    metSource:{objectId:id,department,date,artist}};
}
export const metRank = id => createHash('sha256').update('met-object-' + id).digest().readUInt32BE(0);
