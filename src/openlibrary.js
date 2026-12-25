// Subject endpoints return works, not individual editions. Store bibliographic facts only.
export function openLibraryRecord(work, domain, subject) {
  const key = String(work.key || '');
  const title = String(work.title || '').replace(/\s+/g,' ').trim();
  if (!/^\/works\/OL\d+W$/.test(key) || !title) return null;
  const author = String(work.authors?.[0]?.name || '').replace(/\s+/g,' ').trim().slice(0,160);
  const year = Number.isInteger(work.first_publish_year) ? work.first_publish_year : null;
  const url = 'https://openlibrary.org' + key;
  return {
    id:'openlibrary-' + key.split('/').pop().toLowerCase(), type:'book', domain,
    name:title.slice(0,500),
    summary:('Open Library work' + (author ? ' · ' + author : '') + (year ? ' · First published ' + year : '')).slice(0,240),
    url, source:'https://openlibrary.org/subjects/' + subject + '.json',
    tags:[domain,'open-library','book'], pricing:'unknown', reviewedAt:null,
    openLibrarySource:{work:key,subject,author,year}
  };
}
