import {resourceBucket} from '../public/resource-buckets.js';
const excluded=/\b(weapon|firearm|ammunition|explosive|missile|ballistic|rifle|armament|sword|dagger|gun)s?\b/i;
const clean=s=>String(s || '').replace(/\s+/g,' ').trim();
export function ngaArtwork(row, revision) {
  const raw=String(row?.objectid || ''), title=clean(row?.title), kind=clean(row?.classification);
  if(!/^\d{1,9}$/.test(raw) || !/^[a-f0-9]{40}$/.test(revision) || row.accessioned!=='1' ||
     row.isvirtual!=='0' || !title || excluded.test(title+' '+kind))return null;
  const id='nga-art-'+raw, pack='nga-artworks-'+resourceBucket(raw)[0];
  const slug=title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-$/,'');
  const artist=clean(row.attribution).slice(0,160),date=clean(row.displaydate).slice(0,100);
  return {id,pack,name:title.slice(0,500),type:'reference',domain:'arts',virtual:true,
    summary:([artist,kind,date,'National Gallery of Art'].filter(Boolean).join(' · ')).slice(0,240),
    url:'https://www.nga.gov/artworks/'+raw+(slug?'-'+slug:''),
    source:'https://github.com/NationalGalleryOfArt/opendata/blob/'+revision+'/data/objects.csv',
    tags:['arts','museum','national-gallery'],pricing:'unknown',
    ngaSource:{id:raw,uuid:clean(row.uuid),artist,classification:kind.slice(0,100),date,metadataLicense:'CC0-1.0'}};
}
