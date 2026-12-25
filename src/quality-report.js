import { DOMAINS, domainOf } from './catalog.js';
import { sourceKind, SOURCES } from './provenance.js';
import { html } from './static-pages.js';

export function qualityReport(entries, asOf = new Date().toISOString().slice(0,10)) {
  const cutoff=Date.parse(asOf)-30*86400000;
  const empty=() => ({listings:0,bySource:{},linkChecked:0,reachable:0,redirect:0,
    missing:0,restricted:0,otherLinkResult:0,staleLinkChecks:0,
    publicRepositories:0,productPriceReviews:0,datedReviews:0});
  const total=empty(), domains=Object.fromEntries(Object.keys(DOMAINS).map(d => [d,empty()]));
  for (const e of entries) {
    for (const counts of [total,domains[domainOf(e)]]) {
      counts.listings++;
      const source=sourceKind(e);
      counts.bySource[source]=(counts.bySource[source] || 0)+1;
      if (e.linkHealth) {
        counts.linkChecked++;
        const status=e.linkHealth.status;
        if (status >= 200 && status < 300) counts.reachable++;
        else if (status >= 300 && status < 400) counts.redirect++;
        else if ([404,410].includes(status)) counts.missing++;
        else if ([401,403,429].includes(status)) counts.restricted++;
        else counts.otherLinkResult++;
        const date=Date.parse(e.linkHealth.checkedAt);
        if (!Number.isFinite(date) || date<cutoff) counts.staleLinkChecks++;
      }
      if (e.repositoryHealth?.status === 'public') counts.publicRepositories++;
      if (e.pricingEvidence?.scope === 'product') counts.productPriceReviews++;
      if (e.reviewedAt) counts.datedReviews++;
    }
  }
  return {version:1,asOf,scope:'Listing-level evidence; checks do not certify safety, accuracy or availability today.',
    total,domains};
}

export function qualityPage(report) {
  const rows=Object.entries(report.domains).map(([domain,c]) =>
    '<tr><th scope="row"><a href="../#explore?domain='+html(domain)+'">'+html(DOMAINS[domain])+'</a></th>'+
    [c.listings,Object.keys(c.bySource).length,c.linkChecked,c.reachable,c.staleLinkChecks,
      c.publicRepositories,c.productPriceReviews].map(n => '<td>'+n.toLocaleString('en-US')+'</td>').join('')+'</tr>').join('');
  const sources=Object.entries(report.total.bySource).sort((a,b) => b[1]-a[1]).map(([source,count]) =>
    '<li>'+html(SOURCES[source] || source)+' · '+count.toLocaleString('en-US')+'</li>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>Catalog quality · IndexSutra</title><link rel="stylesheet" href="../style.css"></head><body>'+
    '<main class="shell"><section class="panel"><p><a href="../">← IndexSutra</a></p>'+
    '<h1>Catalog quality</h1><p>Snapshot '+html(report.asOf)+'. '+html(report.scope)+'</p>'+
    '<p>Link checks are recorded HEAD results. Reachable means a recorded 2xx response. '+
    'Stale means older than 30 days or undated. Repository counts are listings with public repository evidence, '+
    'and pricing reviews cover the product itself. One listing can have several kinds of evidence.</p>'+
    '<p><a href="../api/v1/quality.json">Download quality report (JSON)</a></p></section>'+
    '<section class="panel"><h2>By domain</h2><div style="overflow-x:auto"><table><thead><tr>'+
    ['Domain','Listings','Sources','Link checks','Reachable','Stale checks','Public repo listings','Price reviews']
      .map(t => '<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div></section>'+
    '<section class="panel"><h2>Source distribution</h2><ul>'+sources+'</ul></section></main></body></html>';
}
