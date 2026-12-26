import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DOMAINS, root, loadCatalog, searchCatalog } from '../src/catalog.js';
import { parseCurated } from '../src/curation.js';
import { githubRepository } from '../src/quality.js';
import { checkableUrl, publicIPv4 } from '../src/public-links.js';
import { resourcePage, topicPage, sitemap } from '../src/static-pages.js';
import { catalogRows, bookDomain, bookLanguages } from '../src/gutenberg.js';
import { censusRecord } from '../src/census.js';
const revision = 'a'.repeat(40);
test('Census importer accepts public CC0 catalog entries only', () => {
  const item = {'@type':'Dataset',rights:'public',license:'https://creativecommons.org/publicdomain/zero/1.0/',
    identifier:'http://api.census.gov/data/id/Test2020',title:'Health survey',
    distribution:[{accessURL:'https://api.census.gov/data/2020/test'}]};
  assert.equal(censusRecord(item).domain,'health');
  assert.equal(censusRecord({...item,rights:'restricted'}),null);
  assert.equal(censusRecord({...item,license:'unknown'}),null);
});
test('Gutenberg CSV handles quoted lines and classifies editorial shelves', () => {
  assert.deepEqual([...catalogRows('Title,Authors\r\n"A, B","One ""Two""\nThree"\r\n')],
    [['Title','Authors'],['A, B','One "Two"\nThree']]);
  assert.equal(bookDomain('Category: Law & Criminology'), 'law');
  assert.equal(bookDomain('Category: Historical Novels; Category: History - Modern (1750+)'), 'reading');
  assert.equal(bookDomain('Category: Science - Earth/Agricultural/Farming'), 'agriculture');
  assert.deepEqual(bookLanguages('en; fr; en'), ['en','fr']);
});
test('curated formats retain pinned provenance and reject unsafe or unrelated links', () => {
  const source = {repo:'example/list',domain:'data',type:'dataset'};
  const entries = parseCurated('## Datasets\n- [Useful](https://example.org/data) - Open data for testing.\n- [Issue](https://github.com/foo/bar/issues/1)\n- [Bad](https://user:pass@example.org/)\n- [Useful again](https://example.org/data)',source,revision);
  assert.equal(entries.length,1);
  assert.ok(entries[0].source.includes(revision));
  assert.equal(entries[0].curatedSource.section,'Datasets');
  assert.equal(parseCurated('* |OK_ICON| `Example - A dataset <https://example.org/data>`_', {...source,format:'rst'},revision).length,1);
  assert.equal(parseCurated('| Name | [Go!](https://example.org/) |', {...source,table:true},revision)[0].name,'Name');
  const course = parseCurated('## Intro to ML\nAn introductory course.\n🔗 [Link to Course](https://example.org/course)', {...source,type:'course',format:'course-blocks'},revision);
  assert.equal(course[0].name,'Intro to ML');
});
test('public checks reject private addresses and distinguish repository scope', () => {
  for (const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','192.168.1.1','100.64.0.1']) assert.equal(publicIPv4(ip),false);
  assert.equal(publicIPv4('8.8.8.8'),true);
  for (const url of ['http://example.org','https://localhost','https://127.0.0.1','https://example.org:8443','https://[::1]/']) assert.equal(checkableUrl(url),null);
  assert.equal(githubRepository('https://github.com/Owner/Repo/tree/main/a'),'owner/repo');
  assert.equal(githubRepository('https://github.com/topics/data'),null);
});
test('published catalog covers every domain and quality filters use scoped evidence', async () => {
  const sampledDomains=new Set();
  const entries = await loadCatalog({select:e=>{
    if (!e.pack) return true;
    const domain=e.domain || 'ai';
    if (sampledDomains.has(domain)) return false;
    sampledDomains.add(domain); return true;
  }});
  for (const domain of Object.keys(DOMAINS)) assert.ok(entries.some(e => e.domain === domain),domain);
  const publicRepos = searchCatalog(entries,{quality:'public-repo'});
  assert.ok(publicRepos.length > 100);
  assert.ok(publicRepos.every(e => e.repositoryHealth.status === 'public'));
  const reachable = searchCatalog(entries,{quality:'reachable-link'});
  assert.ok(reachable.every(e => e.linkHealth.status >= 200 && e.linkHealth.status < 300));
  const manifest = JSON.parse(await readFile(join(root,'data/curated-manifest.json'),'utf8'));
  const raw = JSON.parse(await readFile(join(root,'data/indexes/curated-resources.json'),'utf8'));
  assert.equal(manifest.reduce((n,m) => n+m.added+(m.retained || 0),0),raw.length);
});
test('large source adapters retain distinct provenance without article text', async () => {
  const entries = await loadCatalog({select:e=>!e.pack});
  const papers = entries.filter(e => e.type === 'paper');
  assert.ok(papers.length > 1000);
  assert.ok(papers.every(e => e.crossrefSource?.doi && e.source.startsWith('https://api.crossref.org/works/') &&
    e.url.startsWith('https://doi.org/') && !Object.hasOwn(e,'abstract')));
  const wiki = entries.filter(e => e.wikidataSource);
  assert.ok(wiki.length > 100);
  assert.ok(wiki.every(e => e.source === 'https://www.wikidata.org/wiki/' + e.wikidataSource.item));
  assert.ok(entries.some(e => e.curatedSource?.license === 'CC-BY-SA-3.0'));
  const datasets = entries.filter(e => e.dataciteSource);
  assert.ok(datasets.length > 100);
  assert.ok(datasets.every(e => e.type === 'dataset' && e.source.startsWith('https://api.datacite.org/dois/') &&
    e.url.startsWith('https://doi.org/') && e.pricing === 'unknown'));
  const books = entries.filter(e => e.gutenbergSource);
  assert.ok(books.length > 10000);
  assert.ok(books.every(e => e.type === 'book' && e.url === 'https://www.gutenberg.org/ebooks/' + e.gutenbergSource.id));
  const indicators = entries.filter(e => e.worldBankSource);
  assert.ok(indicators.length > 1000);
  assert.ok(indicators.every(e => e.type === 'dataset' && e.url === 'https://data.worldbank.org/indicator/' + e.worldBankSource.code &&
    e.source.startsWith('https://api.worldbank.org/v2/indicator/')));
  const census = entries.filter(e => e.censusSource);
  assert.ok(census.length > 500 && census.every(e => e.censusSource.license === 'CC0-1.0'));
});
test('static pages escape content and sitemap uses absolute URLs', () => {
  const entry = {id:'example',name:'<script>',summary:'A & B',type:'tool',domain:'ai',url:'https://example.org/',source:'https://example.org/'};
  const page = resourcePage(entry,[], 'https://index.example/');
  assert.ok(page.includes('&lt;script&gt;') && !page.includes('<script>'));
  const canonical = page.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
  assert.equal(new URL(canonical,'https://index.example/resources/example.html').href,'https://index.example/resources/example.html');
  assert.ok(topicPage('ai',[entry],1,1).includes('../resources/example.html'));
  assert.ok(sitemap(['resources/example.html'],'https://index.example/').includes('https://index.example/resources/example.html'));
});
