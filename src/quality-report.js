import { DOMAINS, domainOf } from './catalog.js';
import { sourceKind, SOURCES } from './provenance.js';
import { html } from './static-pages.js';

export function qualityReport(entries, asOf = new Date().toISOString().slice(0,10)) {
  const cutoff=Date.parse(asOf)-30*86400000;
  const empty=() => ({listings:0,bySource:{},linkChecked:0,reachable:0,redirect:0,
    missing:0,restricted:0,otherLinkResult:0,staleLinkChecks:0,
    registryDeclaredLicenses:0,sourceDeclaredTerms:0,
    freshLinkChecks:0,freshReachable:0,publicRepositories:0,productPriceReviews:0,datedReviews:0});
  const total=empty(), domains=Object.fromEntries(Object.keys(DOMAINS).map(d => [d,empty()]));
  for (const e of entries) {
    for (const counts of [total,domains[domainOf(e)]]) {
      counts.listings++;
      const source=sourceKind(e);
      counts.bySource[source]=(counts.bySource[source] || 0)+1;
      if (e.crateSource?.license || e.fdroidSource?.license || e.izzySource?.license || e.mozillaAddonSource?.license) counts.registryDeclaredLicenses++;
      if (e.socrataSource?.licenseUrl || e.huggingFaceSource?.license ||
          e.f1dbSource?.license || e.ngaSource?.metadataLicense) counts.sourceDeclaredTerms++;
      if (e.linkHealth) {
        counts.linkChecked++;
        const status=e.linkHealth.status;
        if (status >= 200 && status < 300) counts.reachable++;
        else if (status >= 300 && status < 400) counts.redirect++;
        else if ([404,410].includes(status)) counts.missing++;
        else if ([401,403,429].includes(status)) counts.restricted++;
        else counts.otherLinkResult++;
        const date=Date.parse(e.linkHealth.checkedAt);
        if (!Number.isFinite(date) || date<cutoff || date>=Date.parse(asOf)+86400000) counts.staleLinkChecks++;
        else {
          counts.freshLinkChecks++;
          if (status>=200 && status<300) counts.freshReachable++;
        }
      }
      if (e.repositoryHealth?.status === 'public') counts.publicRepositories++;
      if (e.pricingEvidence?.scope === 'product') counts.productPriceReviews++;
      if (e.reviewedAt) counts.datedReviews++;
    }
  }
  return {version:1,asOf,scope:'Listing-level evidence; checks do not certify safety, accuracy or availability today.',
    total,domains};
}

// Derive these after merging packed and non-packed counts.
export function summarizeQuality(report) {
  for (const c of [report.total,...Object.values(report.domains)]) {
    const sources=Object.entries(c.bySource).sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
    c.evidenceCoverage={freshReachable:c.listings ? c.freshReachable/c.listings : 0,
      publicRepository:c.listings ? c.publicRepositories/c.listings : 0,
      productPricing:c.listings ? c.productPriceReviews/c.listings : 0,
      declaredTerms:c.listings ? (c.sourceDeclaredTerms || 0)/c.listings : 0};
    c.sourceDiversity={sources:sources.length,largestSource:sources[0]?.[0] || null,
      largestSourceCount:sources[0]?.[1] || 0,
      largestSourceShare:c.listings ? (sources[0]?.[1] || 0)/c.listings : 0};
  }
  return report;
}

export function qualityPage(report) {
  summarizeQuality(report);
  const rows=Object.entries(report.domains).map(([domain,c]) =>
    '<tr><th scope="row"><a href="../#explore?domain='+html(domain)+'">'+html(DOMAINS[domain])+'</a></th>'+
    [c.listings,Object.keys(c.bySource).length,c.linkChecked,c.reachable,c.staleLinkChecks,
      c.freshReachable,c.publicRepositories,c.productPriceReviews,c.registryDeclaredLicenses,c.sourceDeclaredTerms || 0].map(n => '<td>'+n.toLocaleString('en-US')+'</td>').join('')+
      '<td>'+(100*c.evidenceCoverage.freshReachable).toFixed(2)+'%</td>'+
      '<td>'+html(c.sourceDiversity.largestSource ? (SOURCES[c.sourceDiversity.largestSource] || c.sourceDiversity.largestSource) : 'None')+
      ' · '+(100*c.sourceDiversity.largestSourceShare).toFixed(1)+'%</td></tr>').join('');
  const sources=Object.entries(report.total.bySource).sort((a,b) => b[1]-a[1]).map(([source,count]) =>
    '<li>'+html(SOURCES[source] || source)+' · '+count.toLocaleString('en-US')+'</li>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>Catalog quality · IndexSutra</title><link rel="stylesheet" href="../style.css"></head><body>'+
    '<main class="shell"><section class="panel"><p><a href="../">← IndexSutra</a></p>'+
    '<h1>Catalog quality</h1><p>Snapshot '+html(report.asOf)+'. '+html(report.scope)+'</p>'+
    '<p>Link checks use HEAD or a limited GET when HEAD is rejected. Reachable means a recorded 2xx response. '+
    'Stale means older than 30 days, undated or future-dated. Fresh reachable counts only recent 2xx checks. '+
    'Source concentration shows the largest source’s share of listings. It is not a quality score. Repository counts are listings with public repository evidence, '+
    'and pricing reviews cover the product itself. Declared terms are source metadata and are not independently verified. Fresh reachable share uses all listings as its denominator. One listing can have several kinds of evidence.</p>'+
    '<p><a href="../api/v1/quality.json">Download quality report (JSON)</a></p></section>'+
    '<section class="panel"><h2>By domain</h2><div style="overflow-x:auto"><table><thead><tr>'+
    ['Domain','Listings','Sources','Link checks','Reachable','Stale checks','Fresh reachable','Public repo listings','Price reviews','Declared licenses','Other declared terms','Fresh reachable share','Largest source share']
      .map(t => '<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div></section>'+
    '<section class="panel"><h2>Source distribution</h2><ul>'+sources+'</ul></section></main></body></html>';
}
