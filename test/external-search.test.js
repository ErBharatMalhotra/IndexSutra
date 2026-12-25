import test from 'node:test';
import assert from 'node:assert/strict';
import { providers, searchExternal } from '../public/external-search.js';

test('external catalog queries and results use safe source links', () => {
  const [crossref,datacite,library] = providers;
  assert.equal(new URL(crossref.url('climate change')).searchParams.get('query.title'),'climate change');
  assert.equal(new URL(datacite.url('a "quoted" title')).hostname,'api.datacite.org');
  assert.equal(new URL(library.url('history')).hostname,'openlibrary.org');
  assert.equal(crossref.results({message:{items:[{DOI:'10.1234/example',title:['A title']},
    {DOI:'javascript:alert(1)',title:['Bad']}]}})[0].url,'https://doi.org/10.1234/example');
  assert.equal(datacite.results({data:[{id:'10.5678/test',attributes:{titles:[{title:'Dataset'}],
    types:{resourceTypeGeneral:'Dataset'}}}]})[0].description,'Dataset');
  assert.equal(library.results({docs:[{key:'/works/OL123W',title:'Book'},{key:'//evil.example',title:'Bad'}]}).length,1);
});
test('external searches isolate provider failures and honor cancellation', async () => {
  const results = [];
  await searchExternal('climate',undefined,r => results.push(r),async url => {
    if (url.includes('crossref')) throw Error('unavailable');
    return {ok:true,json:async () => url.includes('datacite') ? {data:[]} : {docs:[]}};
  });
  assert.equal(results.length,3);
  assert.equal(results.filter(r => r.error).length,1);
  const controller = new AbortController(); controller.abort();
  const cancelled = [];
  await searchExternal('climate',controller.signal,r => cancelled.push(r),async () => ({ok:true,json:async () => ({})}));
  assert.equal(cancelled.length,0);
  await assert.rejects(searchExternal('ab',undefined,()=>{}));
});
