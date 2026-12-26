import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { root, DOMAINS, domainOf, validateResource, canonicalUrl, catalogEnricher } from './catalog.js';
import { sourceKind, SOURCES } from './provenance.js';
import { coverage } from './coverage.js';
import { qualityReport } from './quality-report.js';
import { bookLanguages } from './gutenberg.js';
import { createPackFilter } from '../public/pack-filter.js';

function addCounts(target, source) {
  for (const [key,value] of Object.entries(source)) {
    if (typeof value==='number') target[key]=(target[key] || 0)+value;
    else if (value && typeof value==='object') {
      target[key] ||= {};
      addCounts(target[key],value);
    }
  }
}

// Only one bulk pack is materialized at a time. The browser receives the
// original pack, while the build keeps its filter and aggregate evidence.
export async function scanPackedBuild(entries, registry, {buildFilters=true}={}) {
  const enrich=await catalogEnricher(), packs=[], filters={}, browseCounts=new Map(),
    languageCounts=new Map(), quality=qualityReport(entries);
  const ids=new Set(entries.map(e=>e.id)), urls=new Set(entries.map(e=>canonicalUrl(e.url)));
  let order=entries.length;
  function count(entry) {
    const domain=domainOf(entry);
    if (!browseCounts.has(domain)) browseCounts.set(domain,{count:0,tags:new Map()});
    const group=browseCounts.get(domain); group.count++;
    for (const tag of entry.tags) {
      if ([domain,'api','curated-list'].includes(tag)) continue;
      group.tags.set(tag,(group.tags.get(tag) || 0)+1);
    }
    for (const language of bookLanguages(entry.gutenbergSource?.language))
      languageCounts.set(language,(languageCounts.get(language) || 0)+1);
  }
  function* scan() {
    for (const entry of entries) { count(entry); yield entry; }
    for (const spec of registry) {
      if (!/^[a-z0-9-]+$/.test(spec.id) || !/^[a-z0-9-]+\.json\.gz$/.test(spec.file) ||
          !Object.hasOwn(DOMAINS,spec.domain) || !Object.hasOwn(SOURCES,spec.source))
        throw Error('Invalid pack registry');
      const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',spec.file))).toString('utf8'));
      if (!Array.isArray(rows) || !rows.length) throw Error('Empty pack '+spec.id);
      for (const row of rows) {
        const errors=validateResource(row);
        if (errors.length || !row.virtual || row.pack!==spec.id || domainOf(row)!==spec.domain ||
            sourceKind(row)!==spec.source || !row.id.startsWith(spec.prefix)) throw Error('Invalid pack member '+row.id);
        const url=canonicalUrl(row.url);
        if (ids.has(row.id) || urls.has(url)) throw Error('Duplicate id or URL: '+row.id);
        ids.add(row.id); urls.add(url);
        if (!enrich(row)) throw Error('Unavailable packed member requires source refresh: '+row.id);
      }
      if (buildFilters) filters[spec.id]=createPackFilter(rows);
      packs.push({...spec,count:rows.length,orderBase:order}); order+=rows.length;
      const report=qualityReport(rows);
      addCounts(quality.total,report.total);
      for (const domain of Object.keys(DOMAINS)) addCounts(quality.domains[domain],report.domains[domain]);
      for (const row of rows) { count(row); yield row; }
    }
  }
  const catalogCoverage=coverage(scan());
  return {packs,filters,browseCounts,languageCounts,quality,coverage:catalogCoverage,total:order};
}
