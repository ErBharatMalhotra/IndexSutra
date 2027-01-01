import { searchExternal, providers } from './external-search.js';
import { resourceBucket } from './resource-buckets.js';
import { fmhyPages, fmhyUrl, parseFmhyLive } from './fmhy-live.js';
import { packForResource } from './pack-routing.js';
import { PRICING_OPTIONS } from './pricing-filter.js';
const taxonomy = await (await fetch('./data/taxonomy.json')).json();
const packs = await (await fetch('./data/packs.json')).json();
const packCache = new Map();
async function loadPack(pack) {
  if (!packCache.has(pack.id)) {
    if (packCache.size >= 4) packCache.delete(packCache.keys().next().value);
    packCache.set(pack.id,(async () => {
      const response=await fetch(pack.url);
      if (!response.ok) throw Error('Catalog pack unavailable: ' + pack.id);
      const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
      const rows=await new Response(stream).json();
      if (!Array.isArray(rows) || rows.length !== pack.count) throw Error('Invalid catalog pack');
      return rows;
    })().catch(error => { packCache.delete(pack.id); throw error; }));
  }
  return packCache.get(pack.id);
}
const TYPES = taxonomy.types.map(t => t.type);
const LABELS = Object.fromEntries(taxonomy.types.map(t => [t.type, t.label]));
const DOMAINS = Object.fromEntries(taxonomy.domains.map(d => [d.domain, d.label]));
const languages = new Map((taxonomy.languages || []).map(l => [l.language,l.count]));
const languageNames = new Intl.DisplayNames(['en'], {type:'language',fallback:'code'});
let activeLanguage = '';
const sources = new Map((taxonomy.sources || []).map(s => [s.source,s]));
let activeSource = '';
const domainOf = e => e.domain || 'ai';
const COLORS = {
  tool:['#ece8ff','#5841cc'],agent:['#e2edff','#285cb4'],mcp:['#dff5ef','#11785f'],
  skill:['#fbe6f2','#a73979'],api:['#e1f3fc','#176e95'],model:['#eee5ff','#713dc0'],
  dataset:['#fff0d9','#956111'],framework:['#e2f4e8','#2b8050'],plugin:['#fbe7dd','#a54d2a'],
  prompt:['#f1e7ff','#7546ad'],workflow:['#e0f1f5','#267385'],project:['#e9edf6','#42557f']
};
const ICONS = {
  tool:'<path d="m14 6 4 4-9 9H5v-4Z"/><path d="m12 8 4 4"/>',
  agent:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 7V3m-2 0h4M8 12h1m6 0h1M9 16h6"/>',
  mcp:'<path d="m9 3 2 2-6 6a4 4 0 0 0 6 6l6-6 2 2M15 3l3 3-8 8"/>',
  skill:'<path d="m12 3 2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5Z"/>',
  api:'<path d="m8 5-5 7 5 7m8-14 5 7-5 7m-3-16-2 18"/>',
  model:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  dataset:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  framework:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  plugin:'<path d="M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-7 7v3m0-3a7 7 0 0 1-7-7Z"/>',
  prompt:'<path d="M4 4h16v12H9l-5 4Z M8 8h8m-8 4h5"/>',
  project:'<circle cx="6" cy="5" r="2"/><circle cx="18" cy="7" r="2"/><circle cx="6" cy="19" r="2"/><path d="M6 7v10m12-8c0 5-12 3-12 8"/>',
  workflow:'<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><path d="M6.5 9v5h11v1"/>'
};
const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = value => { try { const u = new URL(value); return u.protocol === 'https:' ? escapeHtml(u.href) : '#'; } catch { return '#'; } };
const icon = type => {
  const [bg, fg] = COLORS[type] || COLORS.tool;
  return '<span class="type-icon" style="--tbg:' + bg + ';--tfg:' + fg + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[type] || '<path d="M4 5h7l2 2h7v13H4Z"/>') + '</svg></span>';
};
let contributors = [], config = {}, pageSize = 12, activeType = '', activeDomain = '', activeTag = '', activePricing = '', activeQuality = '', query = '', lastPage = '#explore', rendered = false;
const searchById = new Map();
let externalRequest;
let searchWorker, workerSequence=0, workerPending='', workerRequest, workerResult;
const visibleSearchRows=new Map();
let contributionRows, contributionPromise;
function loadContributions() {
  contributionPromise ||= fetch('./data/contributor-resources.json').then(response=>{
    if (!response.ok) throw Error('Contributor index unavailable.');
    return response.json();
  }).then(rows=>{contributionRows=rows;}).catch(error=>{contributionPromise=null;throw error;});
  return contributionPromise;
}
function lookupDuplicate(item) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./catalog-search-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      worker.terminate();
      data.error ? reject(Error(data.error)) : resolve(data.exists);
    };
    worker.onerror=()=>{worker.terminate();reject(Error('Duplicate check unavailable.'));};
    worker.postMessage({domains:Object.keys(DOMAINS)});
    worker.postMessage({id:1,lookup:item});
  });
}
function workerSearch(filters,limit) {
  if (!searchWorker) {
    searchWorker=new Worker(new URL('./catalog-search-worker.js',import.meta.url),{type:'module'});
    searchWorker.postMessage({domains:Object.keys(DOMAINS)});
    searchWorker.onmessage=({data})=>{
      if (data.id!==workerSequence) return;
      if (data.progress) {
        if ($('#result-count')) $('#result-count').textContent='Searching '+data.progress.done+'/'+data.progress.total+' catalog shards…';
        return;
      }
      workerPending='';
      if (data.error) {
        if (route().path==='explore' || !location.hash) {
          $('#result-count').textContent='Search unavailable';
          $('#card-list').textContent=data.error+' Try changing the filters.';
        }
        return;
      }
      workerResult={key:workerRequest.key,capacity:workerRequest.limit,rows:data.rows,total:data.total};
      if (route().path==='explore' || !location.hash) renderResults();
    };
    searchWorker.onerror=()=>{
      workerPending='';
      if ($('#card-list')) $('#card-list').textContent='Search could not start. Please reload the page.';
      searchWorker?.terminate(); searchWorker=null;
    };
  }
  const key=JSON.stringify(filters), pending=key+'|'+limit;
  if (workerPending===pending) return;
  workerPending=pending;
  workerRequest={key,limit};
  searchWorker.postMessage({id:++workerSequence,filters,limit});
}
function resetExternalSearch() {
  externalRequest?.abort(); externalRequest = null;
  const panel = $('#external-results');
  if (panel) panel.replaceChildren();
  const button = $('#external-search');
  if (button) button.disabled = query.trim().length < 3;
}
async function runExternalSearch() {
  const panel = $('#external-results');
  if (!panel || query.trim().length < 3) return;
  resetExternalSearch();
  const controller = new AbortController(); externalRequest = controller;
  const button = $('#external-search'); button.disabled = true;
  const sections = new Map();
  for (const provider of providers) {
    const section = document.createElement('section'); section.className = 'panel';
    section.innerHTML = '<h3>' + escapeHtml(provider.label) + '</h3><p>Searching…</p>';
    panel.append(section); sections.set(provider.id,section);
  }
  await searchExternal(query,controller.signal,result => {
    const section = sections.get(result.id);
    if (result.error) { section.innerHTML = '<h3>' + escapeHtml(result.label) + '</h3><p>Source unavailable or rate limited. Try again later.</p>'; return; }
    section.innerHTML = '<h3>' + escapeHtml(result.label) + '</h3>' + (result.results.length ?
      '<ul>' + result.results.map(item => '<li><a target="_blank" rel="noopener noreferrer" href="' + safeUrl(item.url) + '">' +
        escapeHtml(item.title) + ' ↗</a>' + (item.description ? ' · ' + escapeHtml(item.description) : '') + '</li>').join('') + '</ul>' :
      '<p>No matching results returned.</p>');
  });
  if (externalRequest === controller) {
    externalRequest = null;
    if (button.isConnected) button.disabled = query.trim().length < 3;
  }
}
function addSearchRows(rows) {
  for (const row of rows) searchById.set(row.id,row);
}
function currentEntries() {
  return [...searchById.values()].sort((a,b)=>a.order-b.order);
}
const collections = [
  {name:'Learning resources', description:'Courses and textbooks for independent study.', ids:['khan-academy','mit-opencourseware','openstax','nptel']},
  {name:'Privacy essentials', description:'Practical privacy guidance and software.', ids:['privacy-guides','keepassxc','bitwarden','eff-surveillance-self-defense']},
  {name:'Open media toolkit', description:'Tools for creating and editing media.', ids:['blender','gimp','kdenlive','audacity']},
  {name:'Local AI starter kit', description:'Run models and tools on your own machine.', ids:['ollama','open-webui','lm-studio','ollama-api']},
  {name:'AI coding toolkit', description:'Coding agents, editors and browser integrations.', ids:['opencode','aider','cline','playwright-mcp','continue']},
  {name:'MCP essentials', description:'Connect agents to developer tools and documentation.', ids:['github-mcp-server','playwright-mcp','context7','filesystem-mcp']},
  {name:'Build with models', description:'Explore model APIs and agent frameworks.', ids:['openrouter-api','gemini-api','langgraph','pydanticai']}
];
function route() {
  const [path, search = ''] = (location.hash.slice(1) || 'explore').split('?');
  return { path, params: new URLSearchParams(search) };
}
function card(e) {
  const href = e.virtual ? './#resource/' + e.id : './resources/' + e.id + '.html';
  const [bg, fg] = COLORS[e.type] || COLORS.tool;
  return '<article class="card" style="--tbg:' + bg + ';--tfg:' + fg + '">' +
    '<div class="card-top">' + icon(e.type) + '<div><h3><a class="card-title" href="' + href + '" data-resource="' + e.id + '">' + escapeHtml(e.name) + '</a></h3><div class="type-label">' + LABELS[e.type] + '</div></div></div>' +
    '<p>' + escapeHtml(e.summary) + '</p><div class="tags">' + e.tags.map(t => '<button class="tag" data-tag="' + escapeHtml(t) + '">' + escapeHtml(t) + '</button>').join('') + '</div>' +
    '<div class="card-bottom"><span>' + (e.pricingEvidence?.scope === 'list-access' ? 'Free to read' : e.reviewedAt ? 'Reviewed ' + escapeHtml(e.reviewedAt) : 'Source listed') + '</span><a class="text-button" href="' + href + '" data-resource="' + e.id + '">View details →</a></div></article>';
}
function renderResults() {
  const filtered = !!(activeType || activeDomain || activeTag || activePricing || activeQuality || activeLanguage || activeSource || query.trim());
  const filters={q:query.trim(),type:activeType,domain:activeDomain,tag:activeTag,pricing:activePricing,
    quality:activeQuality,language:activeLanguage,source:activeSource};
  const key=JSON.stringify(filters);
  if ((filtered || pageSize>48) && !(workerResult?.key===key && workerResult.capacity>=pageSize)) {
    $('#result-count').textContent = 'Loading…';
    $('#card-list').innerHTML = '<p class="empty">Loading matching resources…</p>';
    $('#more').hidden = true;
    workerSearch(filters,pageSize);
    return;
  }
  const useWorker=filtered || pageSize>48;
  const results=useWorker ? workerResult.rows : currentEntries().filter(e=>e.order<48);
  const count=useWorker ? workerResult.total : taxonomy.domains.reduce((n,d)=>n+d.count,0);
  visibleSearchRows.clear();
  for (const row of results.slice(0,pageSize)) visibleSearchRows.set(row.id,row);
  $('#result-count').textContent = count + ' resources';
  $('#card-list').innerHTML = results.length ? results.slice(0,pageSize).map(card).join('') : '<div class="empty">No resources match these filters. Pricing is shown only when recorded. ' +
    (activePricing ? '<button class="text-button" data-clear-pricing>Clear pricing filter</button>' : 'Try a different search or category.') + '</div>';
  $('#more').hidden = count <= pageSize;
  document.querySelectorAll('[data-type]').forEach(b => {
    const selected = b.dataset.type === activeType;
    b.classList.toggle('active', selected); b.setAttribute('aria-pressed', String(selected));
  });
}
function explore() {
  $('#hero').hidden = false;
  $('#search').value = query;
  $('#view').innerHTML = '<section><div class="section-heading"><div><div class="overline">RESOURCE DIRECTORY</div><h2>Explore the index</h2><p>Browse by topic or type. Entries with more recorded source checks appear first.</p></div><span class="count" id="result-count"></span></div>' +
    (activeTag ? '<p class="tag-filter">Tag: ' + escapeHtml(activeTag) + ' <button class="text-button" data-clear-tag>Clear</button></p>' : '') +
    '<div class="domain-browser"><label for="domain-filter">Browse topics</label><select id="domain-filter"><option value="">All topics</option>' +
    taxonomy.domains.map(d => '<option value="' + d.domain + '"' + (d.domain === activeDomain ? ' selected' : '') + '>' + escapeHtml(d.label) + ' (' + d.count + ')</option>').join('') + '</select></div>' +
    '<div class="filters" aria-label="Resource categories">' + ['',...TYPES].map(t => '<button class="chip" data-type="' + t + '" aria-pressed="false">' + (t ? LABELS[t] : 'All resources') + '</button>').join('') + '</div>' +
    '<div class="filter-row"><label for="pricing-filter">Pricing / access</label><select id="pricing-filter"><option value="">Any pricing</option>' +
    PRICING_OPTIONS.map(p => '<option value="' + p + '"' + (p === activePricing ? ' selected' : '') + '>' + (p === 'free-available' ? 'Free or free tier' : p[0].toUpperCase() + p.slice(1)) + '</option>').join('') + '</select></div>' +
    '<div class="filter-row"><label for="source-filter">Catalog source</label><select id="source-filter"><option value="">All sources</option>' +
    [...sources.values()].map(s => '<option value="' + s.source + '"' + (s.source === activeSource ? ' selected' : '') + '>' + escapeHtml(s.label) + ' (' + s.count + ')</option>').join('') + '</select></div>' +
    '<div class="filter-row"><label for="language-filter">Book language</label><select id="language-filter"><option value="">Any language</option>' +
    [...languages].map(([code,count]) => '<option value="' + code + '"' + (code === activeLanguage ? ' selected' : '') + '>' + escapeHtml(languageNames.of(code)) + ' (' + count + ')</option>').join('') + '</select></div>' +
    '<div class="filter-row"><label for="quality-filter">Source checks</label><select id="quality-filter"><option value="">All sources</option>' +
    [['public-repo','Public GitHub repository'],['active-repo','Public, not archived'],['reachable-link','Link returned 2xx']].map(([v,label]) => '<option value="' + v + '"' + (v === activeQuality ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></div>' +
    '<div class="cards" id="card-list"></div><button class="more" id="more">Load more</button>' +
    '<section class="panel"><h3>Search external catalogs</h3><p>Send your search text to Crossref, DataCite and Open Library for additional live results. These results are separate from the index.</p>' +
    '<button class="text-button" id="external-search"' + (query.trim().length < 3 ? ' disabled' : '') + '>Search external catalogs →</button><div id="external-results" aria-live="polite"></div></section></section>';
  renderResults();
}
const titleCase = s => s.split('-').map(w => w ? w[0].toUpperCase() + w.slice(1) : '').join(' ');
let browseData;
async function renderBrowse() {
  $('#hero').hidden = true;
  $('#view').innerHTML = '<section class="panel"><div class="overline">TOPIC DIRECTORY</div><h2 class="page-title">Browse topics</h2><p>Explore sections and subtopics across the catalog.</p></section><div id="browse-sections"></div>' +
    '<section class="panel"><h3>External source explorer</h3><p>Browse live links from the FMHY wiki.</p><a class="detail-link" href="#source/fmhy">Explore FMHY ↗</a></section>';
  try {
    browseData ||= await (await fetch('./data/browse.json')).json();
    if (!$('#browse-sections')) return;
    $('#browse-sections').innerHTML = browseData.map(d =>
      '<details class="panel browse-section"><summary>' + escapeHtml(d.label) + ' <span class="count">' + d.count + '</span></summary>' +
      '<a class="detail-link" href="#explore?domain=' + d.domain + '">All ' + escapeHtml(d.label) + '</a><div class="browse-tags">' +
      d.sections.map(s => '<a class="detail-link" href="#explore?domain=' + d.domain + '&amp;tag=' + encodeURIComponent(s.tag) + '">' + escapeHtml(titleCase(s.tag)) + ' · ' + s.count + '</a>').join('') + '</div></details>').join('');
  } catch { if ($('#browse-sections')) $('#browse-sections').textContent = 'Could not load topic sections.'; }
}
const fmhyCache = new Map();
async function loadFmhyPage(page) {
  if (!fmhyCache.has(page)) fmhyCache.set(page,(async () => {
    const response=await fetch(fmhyUrl(page),{signal:AbortSignal.timeout(30000)});
    if (!response.ok) throw Error('FMHY source unavailable');
    return parseFmhyLive(await response.text(),page).map(g => ({...g,page}));
  })().catch(error => { fmhyCache.delete(page); throw error; }));
  return fmhyCache.get(page);
}
function renderSourceExplorer() {
  $('#hero').hidden=true;
  $('#view').innerHTML='<section class="panel"><a href="#browse">← Browse topics</a><h2 class="page-title">FMHY source explorer</h2>' +
    '<p>Browse link labels from the live FMHY wiki. Links and notes remain at the original source.</p>' +
    '<label>Source page <select id="fmhy-page">' + fmhyPages.map(([id,label]) => '<option value="' + id + '">' + escapeHtml(label) + '</option>').join('') + '</select></label>' +
    '<label>Search loaded links <input id="source-search" type="search" placeholder="Search FMHY links"></label>' +
    '<button class="text-button" id="fmhy-all">Load all source pages</button><p class="muted" id="fmhy-status" role="status"></p></section><div id="source-groups"></div>';
  let groups=[], limit=250, request=0;
  const render=() => {
    const q=$('#source-search').value.toLowerCase().trim();
    let remaining=limit, total=0;
    const filtered=groups.map(g => ({...g,resources:g.resources.filter(r => !q || g.title.toLowerCase().includes(q) || r.name.toLowerCase().includes(q))})).filter(g => g.resources.length);
    total=filtered.reduce((n,g) => n+g.resources.length,0);
    const markup=[];
    for (const g of filtered) {
      if (remaining<=0) break;
      const rows=g.resources.slice(0,remaining); remaining-=rows.length;
      markup.push('<details class="panel source-group"><summary>' + escapeHtml(g.title) + ' · ' + g.resources.length + '</summary>' +
        '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="https://github.com/fmhy/FMHY/wiki/' + g.page + '">FMHY source ↗</a><div class="browse-tags">' +
        rows.map(r => '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="' + safeUrl(r.url) + '">' + escapeHtml(r.name) + ' ↗</a>').join('') + '</div></details>');
    }
    $('#source-groups').innerHTML=markup.join('') || '<p class="empty">No matching links.</p>';
    if (total>limit) {
      const more=document.createElement('button'); more.className='text-button'; more.textContent='Show more (' + (total-limit) + ' remaining)';
      more.onclick=() => { limit+=250; render(); }; $('#source-groups').append(more);
    }
  };
  const load=async all => {
    const token=++request, page=$('#fmhy-page').value;
    $('#fmhy-status').textContent='Loading live source…';
    const pages=all ? fmhyPages.map(([id]) => id) : [page];
    const results=[]; let failures=0;
    for (let i=0;i<pages.length;i+=3) {
      const batch=await Promise.all(pages.slice(i,i+3).map(id => loadFmhyPage(id).catch(() => { failures++; return []; })));
      results.push(...batch.flat());
    }
    if (token!==request || route().path!=='source/fmhy') return;
    groups=results; limit=250;
    $('#fmhy-status').textContent=groups.reduce((n,g) => n+g.resources.length,0) + ' links loaded from ' + pages.length + ' pages' + (failures ? ' · ' + failures + ' pages unavailable; retry to load them.' : ' · Live upstream');
    render();
  };
  $('#fmhy-page').onchange=() => load(false);
  $('#fmhy-all').onclick=() => load(true);
  $('#source-search').oninput=() => { limit=250; render(); };
  load(false);
}
function renderCollections() {
  $('#hero').hidden = true;
  $('#view').innerHTML = '<section class="panel"><div class="overline">CURATED RESOURCES</div><h2 class="page-title">Collections</h2><p class="muted">Starting points assembled from the index.</p></section>' +
    '<div class="cards">' + collections.map((c,i) => '<article class="card collection-card"><div class="card-top">' + icon('framework') + '<h3>' + escapeHtml(c.name) + '</h3></div><p>' + escapeHtml(c.description) + '</p><a class="text-button" href="#collection/' + i + '">Open collection →</a></article>').join('') + '</div>';
}
async function renderCollection(i) {
  const c = collections[i];
  if (!c) return renderCollections();
  $('#hero').hidden = true;
  const selected = (await Promise.all(c.ids.map(async id => {
    if (searchById.has(id)) return searchById.get(id);
    try { const r = await fetch('./api/v1/resources/' + id + '.json'); return r.ok ? await r.json() : await virtualResource(id); }
    catch { return null; }
  }))).filter(Boolean);
  if (route().path !== 'collection/' + i) return;
  $('#view').innerHTML = '<section class="panel"><a href="#collections">← Collections</a><h2 class="page-title">' + escapeHtml(c.name) + '</h2><p class="muted">' + escapeHtml(c.description) + '</p></section><div class="cards">' + selected.map(card).join('') + '</div>';
}
function contributorRows() {
  const people = new Map(contributors.map(c => [c.handle.toLowerCase(), {...c, count:0}]));
 for (const e of contributionRows || []) if (e.contributor) {
    const key = e.contributor.toLowerCase();
    if (!people.has(key)) people.set(key, {handle:e.contributor, displayName:e.contributor, role:'Contributor', count:0});
    people.get(key).count++;
  }
  return [...people.values()].sort((a,b) => b.count-a.count || a.handle.localeCompare(b.handle));
}
function renderCommunity() {
  $('#hero').hidden = true;
  const people = contributorRows();
  $('#view').innerHTML = '<section class="panel"><div class="overline">OPEN CONTRIBUTIONS</div><h2 class="page-title">Community</h2><p>Submit resources or corrections through the repository.</p><button class="primary" data-submit>Submit a resource</button></section>' +
    '<section class="panel"><h3>Contributor leaderboard</h3><p>Ranked by accepted resource submissions.</p>' +
    (people.length ? '<ol class="leaderboard">' + people.map(p => '<li><a href="#contributor/' + encodeURIComponent(p.handle.toLowerCase()) + '">' + escapeHtml(p.displayName || p.handle) + '</a> · ' + escapeHtml(p.role || 'Contributor') + ' · ' + p.count + ' listings</li>').join('') + '</ol>' : '<p>No credited contributions yet.</p>') + '</section>' +
    '<section class="panel"><h3>README badges</h3><p>Listed projects and contributors can copy badges from their detail pages. Badges indicate inclusion or credit.</p></section>';
}
function renderContributor(handle) {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(handle)) return renderCommunity();
  const person = contributorRows().find(p => p.handle.toLowerCase() === handle);
  if (!person) return renderCommunity();
  const credited = (contributionRows || []).filter(e => e.contributor?.toLowerCase() === handle);
  $('#hero').hidden = true;
  const badge = new URL('./badges/contributor/' + handle + '.svg', document.baseURI).href;
  const page = location.href.split('#')[0] + '#contributor/' + handle;
  $('#view').innerHTML = '<section class="panel"><a href="#community">← Community</a><div class="overline">' + escapeHtml(person.role || 'Contributor') + '</div><h2 class="page-title">' + escapeHtml(person.displayName || person.handle) + '</h2>' +
    '<p>' + credited.length + ' accepted resource contributions.</p><a class="detail-link" target="_blank" rel="noopener noreferrer" href="https://github.com/' + encodeURIComponent(person.handle) + '">GitHub profile ↗</a>' +
    '<img class="badge-preview" src="' + escapeHtml(badge) + '" alt="IndexSutra Contributor"><button class="text-button" id="copy-contributor">Copy badge Markdown</button><textarea id="contributor-code" class="code" readonly hidden></textarea><p id="contributor-status" role="status"></p></section>' +
    (credited.length ? '<div class="cards">' + credited.map(card).join('') + '</div>' : '');
  $('#copy-contributor').addEventListener('click', async () => {
    const markdown = '[![IndexSutra Contributor](' + badge + ')](' + page + ')';
    try { await navigator.clipboard.writeText(markdown); $('#contributor-status').textContent = 'Copied.'; }
    catch { const field = $('#contributor-code'); field.hidden = false; field.value = markdown; field.select(); }
  });
}
function renderDevelopers() {
  $('#hero').hidden = true;
  $('#view').innerHTML = '<section class="panel"><div class="overline">DEVELOPER ACCESS</div><h2 class="page-title">Use the index</h2><p>Read the public catalog as JSON or run the local read-only MCP server.</p></section>' +
    '<section class="panel"><h3>Static JSON endpoints</h3><p>These files work on static hosting.</p><a class="detail-link" href="./api/v1/resources.json">Legacy catalog ↗</a><a class="detail-link" href="./api/v1/types.json">Categories ↗</a><a class="detail-link" href="./api/v1/types/mcp.json">MCP resources ↗</a></section>' +
    '<section class="panel"><h3>Complete catalog</h3><p>Read the v2 manifest for the legacy catalog and compressed resource shards.</p><a class="detail-link" href="./api/v2/manifest.json">V2 manifest ↗</a></section>' +
    '<section class="panel"><h3>Coverage report</h3><p>Counts by topic and evidence type.</p><a class="detail-link" href="./api/v1/coverage.json">Coverage JSON ↗</a><a class="detail-link" href="./topics/index.html">Static topic pages ↗</a></section>' +
    '<section class="panel"><h3>Local search API</h3><p>With the Node server running, use this route for filtered results.</p><pre>GET /api/v1/resources?q=coding&amp;type=agent&amp;limit=20</pre></section>' +
    '<section class="panel"><h3>MCP server</h3><p>Run from the project directory. The server provides search_resources, get_resource, list_categories and list_domains.</p><pre>node scripts/mcp.js</pre><p class="muted">Configure your MCP client with the absolute path to scripts/mcp.js.</p></section>';
}
const detailCache = new Map(), shardCache = new Map();
let overlayPromise;
function packOverlays() {
  overlayPromise ||= fetch('./data/pack-overlays.json.gz').then(response=>{
    if (!response.ok) throw Error('Catalog evidence unavailable.');
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  }).catch(error=>{overlayPromise=null;throw error;});
  return overlayPromise;
}
  let ukRedirectPromise;
  async function virtualResource(id) {
    if (id.startsWith('ukdata-')) {
      ukRedirectPromise ||= fetch('./data/ukdata-redirects.json').then(response => {
        if (!response.ok) throw Error('Redirects unavailable');
        return response.json();
      }).catch(error => { ukRedirectPromise=null; throw error; });
      const redirects=await ukRedirectPromise;
      id=redirects[id] || id;
    }
  const pack=packForResource(id,packs);
  if (pack) {
    const [rows,overlays]=await Promise.all([loadPack(pack),packOverlays()]);
    const entry=rows.find(e=>e.id===id);
    return entry && !overlays[id]?.unavailable ? {...entry,...overlays[id]} : undefined;
  }
  const bucket = resourceBucket(id);
  if (!shardCache.has(bucket)) shardCache.set(bucket,(async () => {
    const response = await fetch('./api/v2/shards/' + bucket + '.json.gz');
    if (!response.ok) throw Error('Shard unavailable');
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  })().catch(error => { shardCache.delete(bucket); throw error; }));
  return (await shardCache.get(bucket)).find(e => e.id === id);
}
async function openResource(id) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id || '')) return;
  const dialog = $('#resource-dialog');
  let e = detailCache.get(id);
  if (!e) {
    try {
      if (packForResource(id,packs) || visibleSearchRows.get(id)?.virtual || searchById.get(id)?.virtual) e = await virtualResource(id);
      else {
        const response = await fetch('./api/v1/resources/' + id + '.json');
        e = response.ok ? await response.json() : await virtualResource(id);
      }
      if (!e) throw Error('Resource details unavailable');
      detailCache.set(id,e);
    } catch {
      if (route().path === 'resource/' + id) {
        $('#resource-content').innerHTML = '<button class="close" data-close aria-label="Close">×</button><p>Resource details could not be loaded. Please try again.</p>';
        if (!dialog.open) dialog.showModal();
      }
      return;
    }
  }
  if (route().path !== 'resource/' + id) return;
  const badge = new URL('./badges/listed.svg', document.baseURI).href;
  const page = location.href.split('#')[0] + '#resource/' + e.id;
  const markdown = '[![Listed on IndexSutra](' + badge + ')](' + page + ')';
  $('#resource-content').innerHTML = '<div class="dialog-head"><div>' + icon(e.type) + '<div class="overline">' + LABELS[e.type] + '</div><h2>' + escapeHtml(e.name) + '</h2></div><button class="close" data-close aria-label="Close">×</button></div>' +
    '<p>' + escapeHtml(e.summary) + '</p><div class="tags">' + e.tags.map(t => '<button class="tag" data-tag="' + escapeHtml(t) + '">' + escapeHtml(t) + '</button>').join('') + '</div>' +
    (e.access ? '<p class="detail-meta">Upstream reports authentication: ' + escapeHtml(e.access.auth) + ' · CORS: ' + escapeHtml(e.access.cors) + '. Confirm with the provider.</p>' : '') +
    (e.repositoryHealth ? '<p class="detail-meta">GitHub repository public · ' + (e.repositoryHealth.archived ? 'Archived' : 'Not archived') + ' · ' + escapeHtml(e.repositoryHealth.stars) + ' stars · checked ' + escapeHtml(e.repositoryHealth.checkedAt) + '. Individual links and code quality are not verified.</p>' : '') +
    (e.ukDataSource ? '<p class="detail-meta">UK Government Data Catalogue · ' + escapeHtml(e.ukDataSource.publisher) + ' · <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/">' + (e.ukDataSource.license === 'OGL-UK-3.0' ? 'Open Government Licence 3.0' : 'Open Government Licence') + '</a>. Metadata adapted by IndexSutra.</p>' : '') +
    (e.canadaSource ? '<p class="detail-meta">Government of Canada · ' + escapeHtml(e.canadaSource.publisher) + ' · <a href="https://open.canada.ca/en/open-government-licence-canada/">Open Government Licence – Canada</a>. Metadata adapted and classified by IndexSutra.</p>' : '') +
    (e.clinicalTrialSource ? '<p class="detail-meta">ClinicalTrials.gov · ' + escapeHtml(e.clinicalTrialSource.id) + ' · ' + escapeHtml(e.clinicalTrialSource.studyType) + ' · ' + escapeHtml(e.clinicalTrialSource.status) + ' · Start: ' + escapeHtml(e.clinicalTrialSource.start || 'Not recorded') + '. Registration does not establish treatment effectiveness.</p>' : '') +
    (e.rorSource ? '<p class="detail-meta">Research Organization Registry · ' + escapeHtml(e.rorSource.id) + ' · ' + escapeHtml(e.rorSource.types.join(', ')) + ' · ' + escapeHtml(e.rorSource.countries.join(', ')) + ' · <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>. Website availability is unverified.</p>' : '') +
    (e.relatedRor ? '<p class="detail-meta">Related ROR records: ' + e.relatedRor.map(url => '<a href="' + safeUrl(url) + '">ROR ↗</a>').join(' · ') + '</p>' : '') +
    (e.wikidataSource ? '<p class="detail-meta">Wikidata ' + escapeHtml(e.wikidataSource.item) + ' · Website listed as official by Wikidata · snapshot ' + escapeHtml(e.wikidataSource.checkedAt) + '. Website availability has not been independently verified. <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a></p>' : '') +
    (e.linkHealth ? '<p class="detail-meta">Link HEAD check: ' + escapeHtml(e.linkHealth.status) + ' · ' + escapeHtml(e.linkHealth.checkedAt) + '. Redirects are not followed.</p>' : '') +
    (e.crossrefSource ? '<p class="detail-meta">Journal: ' + escapeHtml(e.crossrefSource.journal) + ' · ' + escapeHtml(e.crossrefSource.year) + ' · DOI ' + escapeHtml(e.crossrefSource.doi) + '. Access and research validity are unverified.</p>' : '') +
    (e.dataciteSource ? '<p class="detail-meta">DataCite · ' + escapeHtml(e.dataciteSource.doi) + '. Dataset access and licensing depend on the provider.</p>' : '') +
    (e.gutenbergSource ? '<p class="detail-meta">Project Gutenberg catalog · Language ' + escapeHtml(e.gutenbergSource.language) + '. Access and rights vary by jurisdiction.</p>' : '') +
    (e.openLibrarySource ? '<p class="detail-meta">Open Library work · Subject ' + escapeHtml(e.openLibrarySource.subject) + '. Availability and rights vary by edition.</p>' : '') +
      (e.openLibraryDumpSource ? '<p class="detail-meta">Open Library work · Subject ' + escapeHtml(e.openLibraryDumpSource.subject) +
        ' · Snapshot ' + escapeHtml(e.openLibraryDumpSource.dumpDate) + '. Rights vary by edition.</p>' : '') +
      (e.debianSource ? '<p class="detail-meta">Debian ' + escapeHtml(e.debianSource.suite) +
        ' · ' + escapeHtml(e.debianSource.version) + ' · ' + escapeHtml(e.debianSource.architecture) +
        ' · Section ' + escapeHtml(e.debianSource.section) + '. Check the package copyright for license terms.</p>' : '') +
      (e.articSource ? '<p class="detail-meta">Art Institute of Chicago · ' + escapeHtml(e.articSource.department) +
        ' · Public-domain flag from museum metadata. Image rights should be checked at the source.</p>' : '') +
      (e.apisGuruSource ? '<p class="detail-meta">APIs.guru · OpenAPI ' + escapeHtml(e.apisGuruSource.openapiVersion || 'version unknown') +
        ' · ' + escapeHtml(e.apisGuruSource.key) + ' · Updated ' + escapeHtml(e.apisGuruSource.updated || 'unknown') +
        (e.apisGuruSource.docs ? ' · <a href="' + safeUrl(e.apisGuruSource.docs) + '" target="_blank" rel="noopener noreferrer">Documentation ↗</a>' : '') +
        (e.apisGuruSource.origin ? ' · <a href="' + safeUrl(e.apisGuruSource.origin) + '" target="_blank" rel="noopener noreferrer">Upstream spec ↗</a>' : '') +
        '. API availability and pricing are unverified.</p>' : '') +
      (e.openAlexJournalSource ? '<p class="detail-meta">OpenAlex reports DOAJ inclusion' +
        (e.openAlexJournalSource.issn ? ' · ISSN ' + escapeHtml(e.openAlexJournalSource.issn) : '') +
        ' · ' + escapeHtml(e.openAlexJournalSource.worksCount) + ' indexed works.</p>' : '') +
      (e.openAlexSource ? '<p class="detail-meta">OpenAlex topic · ' + escapeHtml(e.openAlexSource.subfield) +
        ' · ' + escapeHtml(e.openAlexSource.worksCount) + ' indexed works.</p>' : '') +
    (e.euDataSource ? '<p class="detail-meta">European data portal · Theme ' + escapeHtml(e.euDataSource.theme) + '. Check the publisher for dataset rights.</p>' : '') +
    (e.federalRegisterSource ? '<p class="detail-meta">U.S. Federal Register · ' + escapeHtml(e.federalRegisterSource.documentType) + ' · Published ' + escapeHtml(e.federalRegisterSource.publicationDate) + '. Consult the official edition for legal research.</p>' : '') +
    (e.metSource ? '<p class="detail-meta">Metropolitan Museum of Art · ' + escapeHtml(e.metSource.department) + ' · ' + escapeHtml(e.metSource.date) + '. Public-domain flag from the collection metadata.</p>' : '') +
    (e.indiaPostSource ? '<p class="detail-meta">Department of Posts, Ministry of Communications, Government of India · Historical snapshot ' + escapeHtml(e.indiaPostSource.sourceDate) + ' · ' + escapeHtml(e.indiaPostSource.officeCount) + ' offices listed. Check India Post for current delivery status.' +
      (e.indiaPostSource.mirrorUrl ? ' · <a href="' + safeUrl(e.indiaPostSource.mirrorUrl) + '">CivicDataLab CSV mirror ↗</a> · <a href="' + safeUrl(e.indiaPostSource.licenseUrl) + '">Government Open Data License - India ↗</a>. CSV adapted; date from filename. Lookup link is a third-party API.' : '') + '</p>' : '') +
    (e.f1dbSource ? '<p class="detail-meta">F1DB contributors · ' + escapeHtml(e.f1dbSource.kind) + ' · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Selected fields reformatted by IndexSutra.</p>' : '') +
    (e.nycParkSource || e.nycSportSource ? '<p class="detail-meta">NYC Parks · ' + escapeHtml((e.nycParkSource || e.nycSportSource).borough) + ' · ' + escapeHtml(e.nycParkSource?.category || e.nycSportSource?.activities?.join(', ') || '') + '. Check NYC Parks for current access and permits.</p>' : '') +
    (e.ngaSource ? '<p class="detail-meta">National Gallery of Art · ' + escapeHtml(e.ngaSource.classification) + ' · ' + escapeHtml(e.ngaSource.date) + '. Collection metadata: CC0. Image rights may differ.</p>' : '') +
    (e.nrhpSource ? '<p class="detail-meta">National Register · ' + escapeHtml(e.nrhpSource.reference) + ' · ' + escapeHtml(e.nrhpSource.state) + ' · Listed ' + escapeHtml(e.nrhpSource.listedDate || 'date unavailable') + '. Check NPS for current status.</p>' : '') +
    (e.planetaryNameSource ? '<p class="detail-meta">IAU nomenclature · ' + escapeHtml(e.planetaryNameSource.target) + ' · ' + escapeHtml(e.planetaryNameSource.featureType) + ' · ' + escapeHtml(e.planetaryNameSource.status) + '. Source: USGS Astrogeology Science Center.</p>' : '') +
    (e.ukBillSource ? '<p class="detail-meta">UK Parliament · ' + (e.ukBillSource.isAct ? 'Act' : 'Bill') + (e.ukBillSource.withdrawn ? ' · Withdrawn' : '') + (e.ukBillSource.defeated ? ' · Defeated' : '') + ' · Stage: ' + escapeHtml(e.ukBillSource.stage || 'Unknown') + ' · House: ' + escapeHtml(e.ukBillSource.house || 'Unknown') + '. Check Parliament for current status.</p>' : '') +
    (e.mitOcwSource ? '<p class="detail-meta">MIT OpenCourseWare · ' + escapeHtml(e.mitOcwSource.topics.join(', ')) + (e.mitOcwSource.features.length ? ' · Materials: ' + escapeHtml(e.mitOcwSource.features.join(', ')) : '') + '. Check the course page for material-specific rights.</p>' : '') +
    (e.androidxSource || e.googleAndroidSource || e.firebaseSource ? '<p class="detail-meta">Google Maven · ' + escapeHtml((e.androidxSource || e.googleAndroidSource || e.firebaseSource).group + ':' + (e.androidxSource || e.googleAndroidSource || e.firebaseSource).artifact) + ' · Listed version ' + escapeHtml((e.androidxSource || e.googleAndroidSource || e.firebaseSource).latest) + ' · ' + escapeHtml((e.androidxSource || e.googleAndroidSource || e.firebaseSource).versionCount) + ' versions. Check compatibility in the project documentation.</p>' : '') +
    (e.wordpressThemeSource ? '<p class="detail-meta">WordPress theme · ' + escapeHtml(e.wordpressThemeSource.slug) + ' · Version ' + escapeHtml(e.wordpressThemeSource.version || 'Unknown') + ' · PHP requirement ' + escapeHtml(e.wordpressThemeSource.requiresPhp || 'Unknown') + (e.wordpressThemeSource.commercial ? ' · Commercial flag set' : '') + '. Check the directory for current terms.</p>' : '') +
    (e.obsidianSource && /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(e.obsidianSource.repo) ? '<p class="detail-meta">Obsidian · ' + escapeHtml(e.obsidianSource.id) + ' · <a target="_blank" rel="noopener noreferrer" href="' + safeUrl('https://github.com/' + e.obsidianSource.repo) + '">Project repository ↗</a>. Directory inclusion does not certify security.</p>' : '') +
    (e.wordpressSource ? '<p class="detail-meta">WordPress.org · ' + escapeHtml(e.wordpressSource.slug) + ' · Version ' + escapeHtml(e.wordpressSource.version) + ' · Updated ' + escapeHtml(e.wordpressSource.updated || 'Unknown') + (e.wordpressSource.activeInstalls != null ? ' · Reported active installs ' + escapeHtml(e.wordpressSource.activeInstalls) : '') + (e.wordpressSource.tags?.length ? ' · Tags: ' + escapeHtml(e.wordpressSource.tags.join(', ')) : '') + '. Directory listing does not certify security.</p>' : '') +
    (e.smithsonianSource ? '<p class="detail-meta">Smithsonian · ' + escapeHtml(e.smithsonianSource.collection) + ' · ' + escapeHtml(e.smithsonianSource.recordId) + ' · <a href="' + safeUrl(e.smithsonianSource.licenseUrl) + '">CC0 metadata ↗</a>. Media rights may differ. No media is reproduced.</p>' : '') +
    (e.googleFontsSource ? '<p class="detail-meta">Google Fonts · ' + escapeHtml(e.googleFontsSource.category || 'Typeface') + ' · <a href="' + safeUrl(e.googleFontsSource.licenseUrl) + '">' + escapeHtml(e.googleFontsSource.license) + ' ↗</a> · Subsets: ' + escapeHtml(e.googleFontsSource.subsets.join(', ')) + '. Check the family license for terms.</p>' : '') +
    (e.homeAssistantSource ? '<p class="detail-meta">Home Assistant · ' + escapeHtml(e.homeAssistantSource.iotClass || 'Connection class unspecified') + ' · Quality scale: ' + escapeHtml(e.homeAssistantSource.qualityScale || 'Unrated') + '. Source declarations may change.</p>' : '') +
    (e.openVsxSource ? '<p class="detail-meta">Open VSX · ' + escapeHtml(e.openVsxSource.namespace + '.' + e.openVsxSource.name) + ' · Version ' + escapeHtml(e.openVsxSource.version) + '. Namespace verification does not certify extension safety.</p>' : '') +
    (e.pypiSource ? '<p class="detail-meta">PyPI registered project · ' + escapeHtml(e.pypiSource.name) + '. Registration does not verify installability, license or safety.</p>' : '') +
    (e.mcpRegistrySource ? '<p class="detail-meta">MCP Registry · ' + escapeHtml(e.mcpRegistrySource.name) + ' · Version ' + escapeHtml(e.mcpRegistrySource.version) + ' · ' + escapeHtml([...e.mcpRegistrySource.transports,...e.mcpRegistrySource.packageTypes].join(', ')) + '. Registry publication does not verify safety or availability.</p>' : '') +
    (e.flathubSource ? '<p class="detail-meta">Flathub · ' + escapeHtml(e.flathubSource.id) + ' · ' + escapeHtml(e.flathubSource.arches.join(', ')) + ' · Declared project license: ' + escapeHtml(e.flathubSource.projectLicense || 'Unknown') + '. Check the listing for current terms.</p>' : '') +
    (e.agrovocSource ? '<p class="detail-meta">FAO AGROVOC · ' + escapeHtml(e.agrovocSource.id) + ' · <a href="https://creativecommons.org/licenses/by/3.0/igo/">CC BY IGO 3.0</a>. Metadata adapted. ' + escapeHtml(Object.entries(e.agrovocSource.labels).map(([k,v])=>k+': '+v).join(' · ')) + '</p>' : '') +
    (e.fdcBrandedSource ? '<p class="detail-meta">USDA FoodData Central · ' + escapeHtml(e.fdcBrandedSource.brand) + ' · ' + escapeHtml(e.fdcBrandedSource.country) + ' · Barcode ' + escapeHtml(e.fdcBrandedSource.gtin) + ' · Modified ' + escapeHtml(e.fdcBrandedSource.modified || 'Unknown') + ' · <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>. Product details may change.</p>' : '') +
    (e.foodDataSource ? '<p class="detail-meta">USDA FoodData Central · ' + escapeHtml(e.foodDataSource.dataset) + ' · ' + escapeHtml(e.foodDataSource.category) + '. Consult the source for nutrient values.</p>' : '') +
    (e.glottologSource ? '<p class="detail-meta">Glottolog · ' + escapeHtml(e.glottologSource.code) + ' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Hammarström, Forkel, Haspelmath &amp; Bank, Max Planck Institute for Evolutionary Anthropology. Metadata adapted.</p>' : '') +
    (e.worldBankProjectSource ? '<p class="detail-meta">World Bank project ' + escapeHtml(e.worldBankProjectSource.id) + ' · ' + escapeHtml(e.worldBankProjectSource.country) + ' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Metadata adapted.</p>' : '') +
    (e.uniprotSource ? '<p class="detail-meta">UniProt Consortium · Swiss-Prot ' + escapeHtml(e.uniprotSource.release) + ' · ' + escapeHtml(e.uniprotSource.accession) + ' · ' + escapeHtml(e.uniprotSource.organism) + ' · ' + escapeHtml(e.uniprotSource.existence || 'Existence not recorded') + ' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Metadata adapted.</p>' : '') +
    (e.meshSource ? '<p class="detail-meta">National Library of Medicine · MeSH ' + escapeHtml(e.meshSource.version) + ' · ' + escapeHtml(e.meshSource.ui) + ' · ' + escapeHtml(e.meshSource.kind) + (e.meshSource.trees.length ? ' · Tree numbers: ' + escapeHtml(e.meshSource.trees.join(', ')) : '') + (e.meshSource.mappedDescriptors.length ? ' · Mapped descriptors: ' + escapeHtml(e.meshSource.mappedDescriptors.join(', ')) : '') + '. NLM does not endorse this project. Check NLM for the latest version.</p>' : '') +
    (e.airportSource ? '<p class="detail-meta">OurAirports · ' + escapeHtml(e.airportSource.type) + ' · ' + escapeHtml(e.airportSource.country) + ' · ' + escapeHtml(e.airportSource.latitude) + ', ' + escapeHtml(e.airportSource.longitude) + ' · Elevation (ft) ' + escapeHtml(e.airportSource.elevationFt ?? 'Unknown') + ' · IATA ' + escapeHtml(e.airportSource.iata || 'None recorded') + ' · ICAO ' + escapeHtml(e.airportSource.icao || 'None recorded') + ' · Scheduled service: ' + (e.airportSource.scheduledService ? 'Yes' : 'No') + '. Public-domain community data; verify with the aviation authority before operational use.</p>' : '') +
    (e.cisaKev ? '<p class="detail-meta"><a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog">CISA Known Exploited Vulnerabilities</a> · Added ' + escapeHtml(e.cisaKev.dateAdded) + ' · Vendor remediation due ' + escapeHtml(e.cisaKev.dueDate) + ' · Ransomware use: ' + escapeHtml(e.cisaKev.ransomware) + '. Catalog version ' + escapeHtml(e.cisaKev.catalogVersion) + '.</p>' : '') +
    (e.nvdSource ? '<p class="detail-meta">NIST NVD · ' + escapeHtml(e.nvdSource.status || 'Status unknown') + ' · CVSS ' + escapeHtml(e.nvdSource.cvssScore ?? 'Not scored') + ' · ' + escapeHtml(e.nvdSource.severity || 'Severity not recorded') + (e.nvdSource.weaknesses.length ? ' · ' + escapeHtml(e.nvdSource.weaknesses.join(', ')) : '') + '. Updated ' + escapeHtml(e.nvdSource.lastModified || 'Unknown') + '. This product uses data from the NVD API but is not endorsed or certified by the NVD.</p>' : '') +
    (e.rfcSource ? '<p class="detail-meta">RFC Editor · Current status: ' + escapeHtml(e.rfcSource.status || 'Unknown') + ' · ' + escapeHtml(e.rfcSource.year || 'Year not listed') + (e.rfcSource.obsoletedBy?.length ? ' · Obsoleted by ' + escapeHtml(e.rfcSource.obsoletedBy.join(', ')) : '') + '. Check the RFC Editor for updates and errata.</p>' : '') +
    (e.usgsSource ? '<p class="detail-meta">USGS ComCat · ' + escapeHtml(e.usgsSource.time) + ' · Magnitude ' + escapeHtml(e.usgsSource.magnitude) + ' ' + escapeHtml(e.usgsSource.magnitudeType) + ' · Depth (km) ' + escapeHtml(e.usgsSource.depthKm ?? 'Not recorded') + ' · ' + escapeHtml(e.usgsSource.latitude) + ', ' + escapeHtml(e.usgsSource.longitude) + ' · Network ' + escapeHtml(e.usgsSource.network) + '. Event estimates may be revised.</p>' : '') +
    (e.gbifSource ? '<p class="detail-meta">GBIF Secretariat · Backbone Taxonomy · Accepted species · ' + escapeHtml(e.gbifSource.kingdom) + ' · ' + escapeHtml(e.gbifSource.family) + ' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Metadata adapted. <a href="https://doi.org/10.15468/39omei">Dataset DOI</a></p>' : '') +
    (e.ghcnSource ? '<p class="detail-meta">NOAA GHCN-Daily · ' + escapeHtml(e.ghcnSource.latitude) + ', ' + escapeHtml(e.ghcnSource.longitude) + ' · Elevation (m) ' + escapeHtml(e.ghcnSource.elevationMeters ?? 'Not recorded') + ' · Inventory ' + escapeHtml(e.ghcnSource.firstYear) + '–' + escapeHtml(e.ghcnSource.lastYear) + ' · Elements: ' + escapeHtml(e.ghcnSource.elements.join(', ')) + '. Years span unflagged observations across elements; coverage may have gaps.</p>' : '') +
    (e.exoplanetSource ? '<p class="detail-meta">NASA Exoplanet Archive · Host ' + escapeHtml(e.exoplanetSource.host) + ' · Discovery method ' + escapeHtml(e.exoplanetSource.method || 'Not recorded') + ' · Year ' + escapeHtml(e.exoplanetSource.discoveryYear ?? 'Not recorded') + ' · Radius (Earth radii) ' + escapeHtml(e.exoplanetSource.radiusEarth ?? 'Not recorded') + ' · Orbital period (days) ' + escapeHtml(e.exoplanetSource.orbitalPeriodDays ?? 'Not recorded') + '. Composite parameters may come from different references. Consult the archive for uncertainties.</p>' : '') +
    (e.geoNamesSource ? '<p class="detail-meta"><a href="https://www.geonames.org/">GeoNames</a> · ' + escapeHtml(e.geoNamesSource.country) + ' · ' + escapeHtml(e.geoNamesSource.latitude) + ', ' + escapeHtml(e.geoNamesSource.longitude) + ' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Metadata adapted.</p>' : '') +
      (e.memberSource ? '<p class="detail-meta">Crossref member · ' + escapeHtml(e.memberSource.id) + ' · ' + escapeHtml(e.memberSource.location || 'Location unknown') + ' · ' + escapeHtml(e.memberSource.doiCount) + ' deposited DOIs (registry snapshot). Membership does not certify publication quality.</p>' : '') +
      (e.crateSource ? '<p class="detail-meta">crates.io · ' + escapeHtml(e.crateSource.version) + ' · ' + escapeHtml(e.crateSource.license || 'License not declared') + ' · ' + escapeHtml(e.crateSource.updated) + '. License as declared by the registry.</p>' : '') +
      (e.wikidataEntitySource ? '<p class="detail-meta">Wikidata · ' + escapeHtml(e.wikidataEntitySource.id) + ' · Direct instance of ' + escapeHtml(e.wikidataEntitySource.class) + ' · CC0</p>' : '') +
      (e.wikiPageSource ? '<p class="detail-meta">Wikimedia · ' + escapeHtml(e.wikiPageSource.project) + ' · ' + escapeHtml(e.wikiPageSource.language) + ' · Page ' + escapeHtml(e.wikiPageSource.pageId) + '. Check the source page for licensing.</p>' : '') +
      (e.izzySource ? '<p class="detail-meta">IzzyOnDroid · '+escapeHtml(e.izzySource.version)+' · '+escapeHtml(e.izzySource.license || 'License not declared')+' · '+escapeHtml(e.izzySource.package)+'</p>' : '') +
      (e.jplSource ? '<p class="detail-meta">NASA/JPL SBDB · SPK-ID '+escapeHtml(e.jplSource.spkid)+' · Orbit class '+escapeHtml(e.jplSource.orbitClass)+'. Consult JPL for current data.</p>' : '') +
      (e.clevelandSource ? '<p class="detail-meta">Cleveland Museum of Art · '+escapeHtml(e.clevelandSource.kind)+' · '+escapeHtml(e.clevelandSource.date)+' · CC0 metadata. Image rights may differ.</p>' : '') +
      (e.npmSource ? '<p class="detail-meta">npm · '+escapeHtml(e.npmSource.version)+' · '+escapeHtml(e.npmSource.license || 'License not declared')+'. Check package terms before use.</p>' : '') +
      (e.huggingFaceSource ? '<p class="detail-meta">Hugging Face · '+escapeHtml(e.huggingFaceSource.task || e.huggingFaceSource.kind)+' · '+(e.huggingFaceSource.gated ? 'Gated access' : 'Check access terms')+' · '+escapeHtml(e.huggingFaceSource.license || 'License not declared')+' · Metadata updated '+escapeHtml(e.huggingFaceSource.lastModified || 'Unknown')+'.</p>' : '') +
      (e.socrataSource ? '<p class="detail-meta">Socrata · '+escapeHtml(e.socrataSource.publisher)+' · <a href="'+escapeHtml(e.socrataSource.licenseUrl)+'">'+escapeHtml(e.socrataSource.license)+'</a>. Metadata reformatted from the source catalog.</p>' : '') +
      (e.fdroidSource ? '<p class="detail-meta">F-Droid · ' + escapeHtml(e.fdroidSource.package) + ' · ' + escapeHtml(e.fdroidSource.version || 'Version unknown') + ' · ' + escapeHtml(e.fdroidSource.license || 'License unknown') + ' · ' + escapeHtml(e.fdroidSource.updated || '') + '. Check app terms on F-Droid.</p>' : '') +
      (e.eiaSource ? '<p class="detail-meta">U.S. Energy Information Administration · ' + escapeHtml(e.eiaSource.id) + ' · ' + escapeHtml(e.eiaSource.units || 'Units unknown') + ' · ' + escapeHtml(e.eiaSource.start) + '–' + escapeHtml(e.eiaSource.end) + '. Series API requires an EIA key. Bulk downloads are available from EIA.</p>' : '') +
      (e.usCodeSource ? '<p class="detail-meta">United States Code · Title ' + escapeHtml(e.usCodeSource.title) + ' · Section ' + escapeHtml(e.usCodeSource.section) + ' · Release ' + escapeHtml(e.usCodeSource.release) + '. Consult the official current text and notes for legal research.</p>' : '') +
      (e.musicbrainzSource ? '<p class="detail-meta">MusicBrainz · ' + escapeHtml(e.musicbrainzSource.id) + ' · Snapshot ' + escapeHtml(e.musicbrainzSource.snapshot) + ' · <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>. Artist metadata only.</p>' : '') +
      (e.cranSource ? '<p class="detail-meta">CRAN · ' + escapeHtml(e.cranSource.name) + ' ' + escapeHtml(e.cranSource.version) + ' · ' + escapeHtml(e.cranSource.license) + ' · Published ' + escapeHtml(e.cranSource.published || 'Unknown') + '. Check package terms.</p>' : '') +
      (e.unescoHeritageSource ? '<p class="detail-meta">UNESCO World Heritage List · ' + escapeHtml(e.unescoHeritageSource.category) + ' · Inscribed ' + escapeHtml(e.unescoHeritageSource.year) + ' · ' + escapeHtml(e.unescoHeritageSource.countries.join(', ')) + ' · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Metadata adapted from UNESCO.</p>' : '') +
      (e.crossrefLicenseSource ? '<p class="detail-meta">Crossref · Version of record · ' + escapeHtml(e.crossrefLicenseSource.year) + ' · <a href="' + escapeHtml(e.crossrefLicenseSource.licenseUrl) + '">Source-declared CC BY license</a>. Check publisher terms.</p>' : '') +
      (e.openAlexIndexJournalSource ? '<p class="detail-meta">OpenAlex journal · ISSN-L ' + escapeHtml(e.openAlexIndexJournalSource.issn) + ' · ' + escapeHtml(e.openAlexIndexJournalSource.worksCount) + ' indexed works. Inclusion does not certify journal quality.</p>' : '') +
      (e.godotAssetSource ? '<p class="detail-meta">Godot Asset Library · ' + escapeHtml(e.godotAssetSource.kind) + ' · Godot ' + escapeHtml(e.godotAssetSource.engineVersion) + ' · ' + escapeHtml(e.godotAssetSource.license || 'License not recorded') + ' · Updated ' + escapeHtml(e.godotAssetSource.updated || 'Unknown') + '. Check the listing for current compatibility and terms.</p>' : '') +
      (e.mozillaAddonSource ? '<p class="detail-meta">Mozilla Add-ons · ' + escapeHtml(e.mozillaAddonSource.version) + ' · ' + escapeHtml(e.mozillaAddonSource.license || 'License not recorded') + ' · ' + escapeHtml(e.mozillaAddonSource.updated) + '. Check permissions and terms on the listing.</p>' : '') +
      (e.openAlexWorkSource ? '<p class="detail-meta">OpenAlex · ' + escapeHtml(e.openAlexWorkSource.id) + ' · ' + escapeHtml(e.openAlexWorkSource.doi) + ' · ' + (e.openAlexWorkSource.openAccess ? 'Open access reported' : 'Open access not reported') + '. Article rights and validity require checking.</p>' : '') +
      (e.homebrewSource ? '<p class="detail-meta">Homebrew · ' + escapeHtml(e.homebrewSource.kind) + ' · ' + escapeHtml(e.homebrewSource.token) + ' · ' + escapeHtml(e.homebrewSource.version || 'Version unknown') + (e.homebrewSource.license ? ' · ' + escapeHtml(e.homebrewSource.license) : '') + '. App terms vary.</p>' : '') +
      (e.worldBankCatalogSource ? '<p class="detail-meta">World Bank · ' + escapeHtml(e.worldBankCatalogSource.sourceName) + ' · ' + escapeHtml(e.worldBankCatalogSource.code) + '. Check source terms.</p>' : '') +
      (e.worldBankSource ? '<p class="detail-meta">World Development Indicators · ' + escapeHtml(e.worldBankSource.code) + ' · ' + escapeHtml(e.worldBankSource.organization) + '.</p>' : '') +
    (e.censusSource ? '<p class="detail-meta">U.S. Census Bureau catalog · CC0 metadata.</p>' : '') +
    (e.curatedSource ? '<p class="detail-meta">Curated source: ' + escapeHtml(e.curatedSource.repo) + ' · ' + escapeHtml(e.curatedSource.section) +
      (e.curatedSource.retained ? ' · Retained from a previous source revision' : '') +
      (e.curatedSource.license ? ' · ' + escapeHtml(e.curatedSource.license) : '') +
      (e.selfhostedSource ? ' · <a href="./third-party/selfhosted-AUTHORS.txt">Authors</a> · <a href="./third-party/selfhosted-LICENSE.txt">License</a> · Metadata adapted and deduplicated.' :
        /^[\w.-]+\/[\w.-]+$/.test(e.curatedSource.repo) ? ' · <a href="./third-party/curated/' + escapeHtml(e.curatedSource.repo.replace('/','--')) + '-LICENSE.txt">License notice</a>' : '') + '</p>' : '') +
    (e.pricingEvidence?.scope === 'list-access' ? '<p class="detail-meta">Free to read the list · checked ' + escapeHtml(e.pricingEvidence.checkedAt) + '. Linked resources may have separate prices. <a href="' + safeUrl(e.pricingEvidence.url) + '" target="_blank" rel="noopener noreferrer">Access source ↗</a></p>' : '') +
    (e.repositoryLicense ? '<p class="detail-meta">Repository license: ' + escapeHtml(e.repositoryLicense.license) + ' · checked ' + escapeHtml(e.repositoryLicense.checkedAt) + '. Hosted services may cost extra. <a href="' + safeUrl(e.repositoryLicense.url) + '" target="_blank" rel="noopener noreferrer">GitHub metadata ↗</a></p>' : '') +
    (e.pricingEvidence?.scope === 'product' ? '<p class="detail-meta">' + escapeHtml(e.pricingEvidence.note) + ' · checked ' + escapeHtml(e.pricingEvidence.checkedAt) + ' <a href="' + safeUrl(e.pricingEvidence.url) + '" target="_blank" rel="noopener noreferrer">Pricing source ↗</a></p>' : '') +
    '<p class="detail-meta">Pricing: ' + escapeHtml(e.pricing || 'unknown') + ' · ' + (e.reviewedAt ? 'Reviewed ' + escapeHtml(e.reviewedAt) : 'Review date not recorded') + '</p>' +
    '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="' + safeUrl(e.url) + '">Visit resource ↗</a>' +
    '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="' + safeUrl(e.source) + '">Source ↗</a>' +
    (e.rorSource?.website ? '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="' + safeUrl(e.rorSource.website) + '">Organization website ↗</a>' : '') +
    (e.federalRegisterSource?.officialPdf ? '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="' + safeUrl(e.federalRegisterSource.officialPdf) + '">Official PDF ↗</a>' : '') +
    (e.via ? '<a class="detail-link" target="_blank" rel="noopener noreferrer" href="' + safeUrl(e.via) + '">Index source ↗</a>' : '') +
    '<div class="panel"><h3>Listed project badge</h3><img class="badge-preview" src="' + escapeHtml(badge) + '" alt="Listed on IndexSutra"><p class="muted">A listing badge indicates inclusion, not certification.</p><button class="text-button" id="copy-badge">Copy Markdown</button><textarea id="badge-code" class="code" readonly hidden></textarea><p id="copy-status" role="status"></p></div>';
  if (!dialog.open) dialog.showModal();
  $('#copy-badge').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(markdown); $('#copy-status').textContent = 'Copied.'; }
    catch { const field = $('#badge-code'); field.hidden = false; field.value = markdown; field.select(); $('#copy-status').textContent = 'Copy the selected Markdown.'; }
  });
}
function renderRoute() {
  const {path, params} = route();
  externalRequest?.abort(); externalRequest = null;
  const section = path.split('/')[0];
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (section === 'resource' || section === 'collection' ? (section === 'resource' ? 'explore' : 'collections') : section)));
  if (section === 'resource') {
    if (!rendered) { explore(); rendered = true; }
    openResource(path.split('/')[1]); return;
  }
  if ($('#resource-dialog').open) $('#resource-dialog').close();
  lastPage = location.hash || '#explore';
  rendered = true;
  if (['community','contributor'].includes(section) && !contributionRows) {
    $('#hero').hidden = true;
    $('#view').innerHTML = '<p class="empty">Loading community index…</p>';
    loadContributions().then(() => { if (route().path === path) renderRoute(); })
      .catch(error => { if (route().path === path) $('#view').textContent = error.message; });
    return;
  }
  if (section === 'browse') renderBrowse();
  else if (path === 'source/fmhy') renderSourceExplorer();
  else if (section === 'collections') renderCollections();
  else if (section === 'collection') renderCollection(Number(path.split('/')[1]));
  else if (section === 'community') renderCommunity();
  else if (section === 'contributor') renderContributor(path.split('/')[1] || '');
  else if (section === 'developers') renderDevelopers();
  else {
    activeTag = /^[a-z0-9-]+$/.test(params.get('tag') || '') ? params.get('tag') : '';
    activeDomain = Object.hasOwn(DOMAINS, params.get('domain')) ? params.get('domain') : '';
    activeType = TYPES.includes(params.get('type')) ? params.get('type') : '';
    query = params.get('q') || '';
    activePricing = PRICING_OPTIONS.includes(params.get('pricing')) ? params.get('pricing') : '';
    activeLanguage = languages.has(params.get('language')) ? params.get('language') : '';
    activeSource = sources.has(params.get('source')) ? params.get('source') : '';
    activeQuality = ['public-repo','active-repo','reachable-link'].includes(params.get('quality')) ? params.get('quality') : '';
    explore();
  }
}
function syncExploreUrl() {
  const params = new URLSearchParams();
  if (activeType) params.set('type', activeType);
  if (activeDomain) params.set('domain', activeDomain);
  if (activeTag) params.set('tag', activeTag);
  if (activePricing) params.set('pricing', activePricing);
  if (activeLanguage) params.set('language', activeLanguage);
  if (activeSource) params.set('source', activeSource);
  if (activeQuality) params.set('quality', activeQuality);
  if (query.trim()) params.set('q', query.trim());
  const hash = '#explore' + (params.size ? '?' + params.toString() : '');
  history.replaceState(null, '', hash);
  lastPage = hash;
}
function openSubmit() { $('#submit-dialog').showModal(); }
function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data,null,2) + '\n'], {type:'application/json'});
  const href = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = href; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
}
document.addEventListener('change', event => {
  if (event.target.id === 'source-filter') {
    activeSource = event.target.value; pageSize = 12; syncExploreUrl(); renderResults();
  }
  if (event.target.id === 'language-filter') {
    activeLanguage = event.target.value; pageSize = 12; syncExploreUrl(); renderResults();
  }
  if (event.target.id === 'domain-filter') {
    activeDomain = event.target.value; pageSize = 12; syncExploreUrl(); renderResults();
  }
  if (event.target.id === 'pricing-filter') {
    activePricing = event.target.value; pageSize = 12; syncExploreUrl(); renderResults();
  }
  if (event.target.id === 'quality-filter') {
    activeQuality = event.target.value; pageSize = 12; syncExploreUrl(); renderResults();
  }
});
document.addEventListener('click', event => {
  if (event.target.closest('#external-search')) { runExternalSearch(); return; }
  const resource = event.target.closest('[data-resource]');
  if (resource && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault(); location.hash = '#resource/' + resource.dataset.resource; return;
  }
  if (event.target.closest('[data-clear-pricing]')) { activePricing = ''; syncExploreUrl(); explore(); }
  if (event.target.closest('[data-clear-tag]')) { activeTag = ''; syncExploreUrl(); explore(); }
  const tag = event.target.closest('[data-tag]');
  if (tag) { location.hash = '#explore?tag=' + encodeURIComponent(tag.dataset.tag); $('#resource-dialog').close(); }
  const type = event.target.closest('[data-type]');
  if (type) { activeType = type.dataset.type; pageSize = 12; syncExploreUrl(); renderResults(); }
  if (event.target.closest('#more')) { pageSize += 12; renderResults(); }
  if (event.target.closest('#contribute,[data-submit]')) openSubmit();
  const close = event.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
});
$('#resource-dialog').addEventListener('close', () => {
  if (location.hash.startsWith('#resource/')) location.hash = lastPage;
});
let searchTimer;
$('#search').addEventListener('input', e => {
  query = e.target.value; pageSize = 12; clearTimeout(searchTimer);
  resetExternalSearch();
  searchTimer = setTimeout(() => { syncExploreUrl(); renderResults(); },120);
});
document.addEventListener('keydown', e => {
  if (e.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName) && !document.querySelector('dialog[open]') && !$('#hero').hidden) {
    e.preventDefault(); $('#search').focus();
  }
});
$('#submit-domain').innerHTML = Object.entries(DOMAINS).map(([key,label]) => '<option value="' + key + '">' + escapeHtml(label) + '</option>').join('');
$('#submit-type').innerHTML = TYPES.map(t => '<option value="' + t + '">' + LABELS[t] + '</option>').join('');
$('#submit-form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.currentTarget));
  const id = f.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const tags = [...new Set(f.tags.toLowerCase().split(',').map(t => t.trim().replace(/\s+/g,'-')).filter(Boolean))];
  const message = $('#form-message'), actions = $('#submission-actions');
  actions.replaceChildren();
  try {
    if (!id || !tags.length || !tags.every(t => /^[a-z0-9-]+$/.test(t))) throw Error('Use a name and valid English tags.');
    if (![f.url,f.source].every(v => new URL(v).protocol === 'https:')) throw Error('Use HTTPS URLs.');
    if (!f.summary.trim()) throw Error('Add a description.');
    if (await lookupDuplicate({id,url:f.url})) throw Error('This ID or URL is already listed.');
    if (f.contributor && !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(f.contributor)) throw Error('Invalid GitHub handle.');
    const record = {id,type:f.type,domain:f.domain,name:f.name.trim(),summary:f.summary.trim(),url:f.url,source:f.source,tags,pricing:'unknown',reviewedAt:null};
    if (f.contributor) record.contributor = f.contributor;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'text-button'; button.textContent = 'Download JSON';
    button.onclick = () => downloadJson(record,id + '.json'); actions.append(button);
    if (/^[\w.-]+\/[\w.-]+$/.test(config.repository || '')) {
      const link = document.createElement('a'); link.className = 'text-button'; link.textContent = 'Open GitHub issue ↗'; link.target = '_blank'; link.rel = 'noopener noreferrer';
      const u = new URL('https://github.com/' + config.repository + '/issues/new');
      u.searchParams.set('title','Listing: ' + record.name); u.searchParams.set('body','Please review this resource:\n\n' + JSON.stringify(record,null,2));
      link.href = u.href; actions.append(link);
    }
    message.textContent = 'Submission prepared. Download it and open a pull request or issue for review.';
  } catch (error) { message.textContent = error.message; }
});
try {
  const response = await fetch('./data/search-preview.json');
  if (!response.ok) throw Error('Catalog could not be loaded.');
  addSearchRows(await response.json());
  try { contributors = await (await fetch('./data/contributors.json')).json(); } catch {}
  try { config = await (await fetch('./data/config.json')).json(); } catch {}
  window.addEventListener('hashchange', renderRoute);
  renderRoute();
  $('#search').disabled=false;
  $('#search').placeholder='Search resources, tags, tools…';
} catch (error) { $('#view').innerHTML = '<p class="empty">' + escapeHtml(error.message) + ' Run the build first.</p>'; }
