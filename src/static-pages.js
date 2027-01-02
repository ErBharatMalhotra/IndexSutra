import { DOMAINS, domainOf, LABELS } from './catalog.js';
import {naicsParent,naicsResourceId} from './naics.js';
export const html = value => String(value ?? '').replace(/[&<>"']/g,c => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));
function layout(title, description, body, prefix, canonical = '') {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>'+html(title)+' | IndexSutra</title><meta name="description" content="'+html(description)+'">' +
    (canonical ? '<link rel="canonical" href="'+html(canonical)+'">' : '') +
    '<link rel="stylesheet" href="'+prefix+'style.css"></head><body><header class="topbar"><div class="topbar-inner shell">' +
    '<a class="brand" href="'+prefix+'"><img src="'+prefix+'mark.svg" alt="" width="39" height="39"><span>IndexSutra<small>OPEN RESOURCE INDEX</small></span></a>' +
    '<nav><a href="'+prefix+'topics/index.html">Topics</a><a href="'+prefix+'#explore">Explore</a></nav></div></header>' +
    '<main class="shell">'+body+'</main></body></html>';
}
// Compact pages retain their own URLs and source links for large catalogs.
function compactLayout(title, description, body, prefix, canonical = '') {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>'+html(title)+' | IndexSutra</title>' +
    // The sitemap uses absolute URLs. A relative self-canonical avoids repeating
    // the deployment hostname across hundreds of thousands of pages.
    (canonical ? '<link rel="canonical" href="'+html(canonical.split('/').at(-1))+'">' : '') +
    '<link rel="stylesheet" href="'+prefix+'style.css"></head><body><nav class="shell">' +
    '<a href="'+prefix+'">IndexSutra</a>' +
    '</nav><main class="shell">'+body+'</main></body></html>';
}
export function resourcePage(entry, related, base = '') {
  const domain = domainOf(entry), path = 'resources/'+entry.id+'.html', prefix = '../';
  const naicsAncestor=entry.naicsSource && naicsParent(entry.naicsSource.code);
  // High-volume reference pages keep their public URLs and source attribution
  // while sharing a smaller HTML template.
  if (entry.gutenbergSource || entry.worldBankProjectSource) {
    const link=(url,label)=>'<a href="'+html(url)+'">'+html(label)+'</a>';
    const license=link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0');
    const note=entry.gutenbergSource ?
      'Project Gutenberg · Language '+html(entry.gutenbergSource.language)+'. Rights vary by jurisdiction.' :
      'World Bank project '+html(entry.worldBankProjectSource.id)+' · '+html(entry.worldBankProjectSource.country)+
        ' · '+license+' · Metadata adapted.';
    return '<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'+
      '<title>'+html(entry.name)+' | IndexSutra</title>'+
      (base?'<link rel=canonical href="'+html(entry.id)+'.html">':'')+
      '<link rel=stylesheet href="../style.css"><main class="shell panel">'+
      link('../','IndexSutra')+' · '+link('../topics/'+domain+'-1.html',DOMAINS[domain])+
      '<h1>'+html(entry.name)+'</h1><p>'+html(entry.summary)+'</p><p>'+note+'</p>'+
      '<p>Pricing / access: '+html(entry.pricing || 'unknown')+'</p>'+
      (entry.repositoryHealth?'<p>Repository checked '+html(entry.repositoryHealth.checkedAt)+
        (entry.repositoryHealth.archived?' · Archived':' · Public, not archived')+'</p>':'')+
      (entry.linkHealth?'<p>Link check '+html(entry.linkHealth.status)+' · '+html(entry.linkHealth.checkedAt)+'</p>':'')+
      '<p>'+link(entry.url,'Visit resource ↗')+(entry.source!==entry.url?' · '+link(entry.source,'Source ↗'):'')+'</p>'+
      (related.length?'<h2>'+(entry.gutenbergSource?'More by this author':'Related resources')+'</h2><ul>'+
        related.map(e=>'<li>'+link(e.id+'.html',e.name)+'</li>').join('')+'</ul>':'')+'</main></html>';
  }
  if (entry.geoNamesSource) {
    const geo=entry.geoNamesSource;
    const body='<section class="panel"><p><a href="../topics/geography-1.html">Geography &amp; Places</a></p>' +
      '<h1>'+html(entry.name)+'</h1><p>'+html(entry.summary)+'</p>' +
      '<p>Coordinates: '+html(geo.latitude)+', '+html(geo.longitude)+'</p>' +
      '<p><a href="'+html(entry.url)+'">GeoNames record ↗</a> · ' +
      '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Metadata adapted.</p></section>';
    return compactLayout(entry.name,entry.summary,body,prefix,base ? base+path : '');
  }
  const body = '<section class="panel"><p><a href="../topics/'+domain+'-1.html">'+html(DOMAINS[domain])+'</a></p>' +
    '<div class="overline">'+html(LABELS[entry.type])+'</div><h1>'+html(entry.name)+'</h1><p>'+html(entry.summary)+'</p>' +
    '<p>Pricing / access: '+html(entry.pricing || 'unknown')+'</p>' +
    (entry.dataciteSource ? '<p>DataCite metadata · '+html(entry.dataciteSource.doi)+' · '+html(entry.dataciteSource.year)+'. Dataset access and licensing depend on the provider.</p>' : '') +
    (entry.gutenbergSource ? '<p>Project Gutenberg catalog · Language '+html(entry.gutenbergSource.language)+'. Access and rights vary by jurisdiction.</p>' : '') +
    (entry.worldBankSource ? '<p>World Development Indicators · '+html(entry.worldBankSource.code)+' · '+html(entry.worldBankSource.organization)+'.</p>' : '') +
    (entry.censusSource ? '<p>U.S. Census Bureau catalog · CC0 metadata.</p>' : '') +
    (entry.openLibrarySource ? '<p>Open Library work · Subject '+html(entry.openLibrarySource.subject)+'. Rights vary by edition.</p>' : '') +
    (entry.euDataSource ? '<p>European data portal · Theme '+html(entry.euDataSource.theme)+'. Check publisher for dataset rights.</p>' : '') +
    (entry.metSource ? '<p>Metropolitan Museum of Art · '+html(entry.metSource.department)+' · '+html(entry.metSource.date)+'. Public-domain collection metadata.</p>' : '') +
    (entry.foodDataSource ? '<p>USDA FoodData Central · '+html(entry.foodDataSource.dataset)+' · '+html(entry.foodDataSource.category)+'.</p>' : '') +
    (entry.glottologSource ? '<p>Glottolog · '+html(entry.glottologSource.code)+' · CC BY 4.0 · Hammarström, Forkel, Haspelmath &amp; Bank, Max Planck Institute for Evolutionary Anthropology. Metadata adapted. <a href="https://creativecommons.org/licenses/by/4.0/">License</a></p>' : '') +
    (entry.worldBankProjectSource ? '<p>World Bank project '+html(entry.worldBankProjectSource.id)+' · '+html(entry.worldBankProjectSource.country)+' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Metadata adapted.</p>' : '') +
    (entry.geoNamesSource ? '<p><a href="https://www.geonames.org/">GeoNames</a> · '+html(entry.geoNamesSource.country)+' · '+html(entry.geoNamesSource.latitude)+', '+html(entry.geoNamesSource.longitude)+' · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Metadata adapted.</p>' : '') +
    (entry.federalRegisterSource ? '<p>U.S. Federal Register · '+html(entry.federalRegisterSource.documentType)+' · '+html(entry.federalRegisterSource.publicationDate)+'. Consult the official edition for legal research.</p>' : '') +
    (entry.nistControlSource ? '<p>NIST SP 800-53 · '+html(entry.nistControlSource.version)+' · '+
      html(entry.nistControlSource.family)+' · '+html(entry.nistControlSource.status)+
      ' · <a href="https://github.com/usnistgov/oscal-content/blob/main/LICENSE.md">NIST OSCAL public-domain notice</a>.</p>' : '') +
    (entry.onetSource ? '<p>O*NET Database '+html(entry.onetSource.version)+
      ' · O*NET Resource Center, U.S. Department of Labor/Employment and Training Administration · '+
      '<a href="https://www.onetcenter.org/license_db.html">CC BY 4.0 terms</a>. Metadata excerpted.</p>' : '') +
    (entry.onetSource?.skills?.length ? '<h2>Documented skills</h2><ul>'+
      entry.onetSource.skills.map(s=>'<li>'+html(s.name)+' · Importance '+html(s.importance)+'</li>').join('')+'</ul>' : '') +
    (entry.naicsSource ? '<p>NAICS 2022 · '+html(entry.naicsSource.code)+
      (naicsAncestor ? ' · <a href="'+html(naicsResourceId(naicsAncestor))+'.html">Parent '+html(naicsAncestor)+'</a>' : '')+'</p>' : '') +
    (entry.europePmcSource ? '<p>Europe PMC · '+html(entry.europePmcSource.author)+' · '+
      html(entry.europePmcSource.journal)+' · '+html(entry.europePmcSource.license)+
      '. Citation metadata adapted; check the article for full attribution.</p>' : '') +
    (entry.repositoryHealth ? '<p>GitHub repository checked '+html(entry.repositoryHealth.checkedAt)+
      (entry.repositoryHealth.archived ? ' · Archived' : ' · Public, not archived')+'.</p>' : '') +
    (entry.linkHealth ? '<p>Link check '+html(entry.linkHealth.status)+' · '+html(entry.linkHealth.checkedAt)+'.</p>' : '') +
    (entry.curatedSource ? '<p>Source: '+html(entry.curatedSource.repo)+' · '+html(entry.curatedSource.license || '')+
      (entry.selfhostedSource ? ' · <a href="../third-party/selfhosted-AUTHORS.txt">Authors</a> · <a href="../third-party/selfhosted-LICENSE.txt">License</a> · Metadata adapted.' :
        /^[\w.-]+\/[\w.-]+$/.test(entry.curatedSource.repo) ? ' · <a href="../third-party/curated/'+html(entry.curatedSource.repo.replace('/','--'))+'-LICENSE.txt">License notice</a>' : '')+'</p>' : '') +
    '<p><a class="detail-link" rel="noopener noreferrer" href="'+html(entry.url)+'">Visit resource ↗</a> ' +
    (entry.source !== entry.url ? '<a class="detail-link" rel="noopener noreferrer" href="'+html(entry.source)+'">Source ↗</a> ' : '') +
    (entry.federalRegisterSource?.officialPdf ? '<a class="detail-link" href="'+html(entry.federalRegisterSource.officialPdf)+'">Official PDF ↗</a>' : '')+'</p></section>' +
    (related.length ? '<section class="panel"><h2>'+(entry.gutenbergSource ? 'More by this author' : 'Related resources')+'</h2><ul>'+related.map(e =>
      '<li><a href="'+html(e.id)+'.html">'+html(e.name)+'</a></li>').join('')+'</ul></section>' : '');
  // Bulk resource pages retain their content and links without repeating the full site header.
  return compactLayout(entry.name,entry.summary,body,prefix,base ? base+path : '');
}
export function topicPage(domain, entries, page, pages, base = '') {
  const body = '<section class="panel"><p><a href="index.html">All topics</a></p><h1>'+html(DOMAINS[domain])+'</h1>' +
    '<p><a href="../#explore?domain='+domain+'">Browse the complete interactive topic</a></p>' +
    '<p>Page '+page+' of '+pages+'</p><ul>'+entries.map(e =>
      '<li><a href="'+(e.virtual ? '../#resource/'+e.id : '../resources/'+e.id+'.html')+'">'+html(e.name)+'</a> · '+html(LABELS[e.type])+'</li>').join('')+'</ul>' +
    '<nav>'+ (page>1 ? '<a href="'+domain+'-'+(page-1)+'.html">Previous</a> ' : '') +
    (page<pages ? '<a href="'+domain+'-'+(page+1)+'.html">Next</a>' : '')+'</nav></section>';
  return layout(DOMAINS[domain]+' — '+page, 'Browse '+DOMAINS[domain]+' resources.',body,'../',
    base ? base+'topics/'+domain+'-'+page+'.html' : '');
}
export function topicsIndex(counts, base = '') {
  const body = '<section class="panel"><h1>Browse all topics</h1><ul>'+Object.entries(DOMAINS).map(([key,label]) =>
    '<li><a href="'+key+'-1.html">'+html(label)+'</a> · '+counts[key]+' resources</li>').join('')+'</ul></section>';
  return layout('Browse all topics','Browse IndexSutra resources by topic.',body,'../',base ? base+'topics/index.html' : '');
}
export function sitemap(paths, base) {
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.map(p => '<url><loc>'+html(base+p)+'</loc></url>').join('')+'</urlset>';
}
