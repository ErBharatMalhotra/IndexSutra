// Opt-in searches only. No query is sent until the visitor selects external search.
const doiUrl = value => {
  const doi = String(value || '').trim();
  return /^10\.\d{4,9}\/\S+$/.test(doi) ?
    'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/') : null;
};
const clean = value => String(value || '').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim().slice(0,300);
export const providers = [
  {
    id:'crossref', label:'Crossref',
    url(query) {
      const u = new URL('https://api.crossref.org/works');
      u.search = new URLSearchParams({'query.title':query,rows:'8',select:'DOI,title,type,container-title'});
      return u.href;
    },
    results(body) {
      return (body.message?.items || []).map(item => ({
        title:clean(item.title?.[0]), url:doiUrl(item.DOI), description:clean(item['container-title']?.[0] || item.type)
      })).filter(item => item.title && item.url);
    }
  },
  {
    id:'datacite', label:'DataCite',
    url(query) {
      const u = new URL('https://api.datacite.org/dois');
      const escaped = query.replace(/[\\"]/g,'\\$&');
      u.search = new URLSearchParams({query:'titles.title:"'+escaped+'"','page[size]':'8',
        'fields[dois]':'doi,titles,types'});
      return u.href;
    },
    results(body) {
      return (body.data || []).map(item => ({
        title:clean(item.attributes?.titles?.[0]?.title), url:doiUrl(item.attributes?.doi || item.id),
        description:clean(item.attributes?.types?.resourceTypeGeneral)
      })).filter(item => item.title && item.url);
    }
  },
  {
    id:'openlibrary', label:'Open Library',
    url(query) {
      const u = new URL('https://openlibrary.org/search.json');
      u.search = new URLSearchParams({q:query,limit:'8',fields:'key,title,author_name,first_publish_year'});
      return u.href;
    },
    results(body) {
      return (body.docs || []).filter(item => /^\/works\/OL\d+W$/.test(item.key || '')).map(item => ({
        title:clean(item.title), url:'https://openlibrary.org'+item.key,
        description:clean([item.author_name?.[0],item.first_publish_year].filter(Boolean).join(' · '))
      })).filter(item => item.title);
    }
  }
];
export async function searchExternal(input, signal, onResult, fetcher = fetch) {
  const query = String(input || '').trim().slice(0,120);
  if (query.length < 3) throw Error('Enter at least three characters.');
  await Promise.all(providers.map(async provider => {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(),30000);
    const abort = () => timeout.abort();
    if (signal?.aborted) abort();
    signal?.addEventListener('abort',abort,{once:true});
    try {
      const response = await fetcher(provider.url(query),{signal:timeout.signal});
      if (!response.ok) throw Error('HTTP '+response.status);
      const results = provider.results(await response.json());
      if (!signal?.aborted) onResult({id:provider.id,label:provider.label,results});
    } catch {
      if (!signal?.aborted) onResult({id:provider.id,label:provider.label,error:true});
    } finally {
      clearTimeout(timer); signal?.removeEventListener('abort',abort);
    }
  }));
}
