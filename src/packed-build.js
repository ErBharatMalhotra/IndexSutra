import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { root, DOMAINS, domainOf, validateResource, canonicalUrl, catalogEnricher } from './catalog.js';
import { sourceKind, SOURCES } from './provenance.js';
import { coverage } from './coverage.js';
import { qualityReport, summarizeQuality } from './quality-report.js';
import { bookLanguages } from './gutenberg.js';
import { createPackFilter } from '../public/pack-filter.js';
import { matchesPricing } from '../public/pricing-filter.js';
import { UniqueKeys } from './unique-keys.js';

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
export async function scanPackedBuild(entries, registry, {buildFilters=true,enricher}={}) {
  const enrich=enricher || await catalogEnricher(), packs=[], filters={}, overlays={}, browseCounts=new Map(), contributions=[],
    languageCounts=new Map(), quality=qualityReport(entries);
  const ids=new UniqueKeys(), urls=new UniqueKeys();
  for(const entry of entries){ids.add(entry.id);urls.add(canonicalUrl(entry.url));}
  let order=entries.length, unavailable=0;
  function count(entry) {
    if (entry.contributor) {
      const {id,name,summary,url,type,domain,tags,virtual,contributor}=entry;
      contributions.push({id,name,summary,url,type,domain,tags,virtual,contributor});
    }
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
      if (spec.resourceIds) {
        const routes=new Set(spec.resourceIds);
        if (routes.size!==spec.resourceIds.length || routes.size!==rows.length || rows.some(row=>!routes.has(row.id)))
          throw Error('Stale resource routing table: '+spec.id);
      }
      const facet={types:new Set(),pricing:new Set(),quality:new Set(),languages:new Set(),tags:new Set()};
      let commonTags=null;
      const available=[];
      for (const row of rows) {
        const errors=validateResource(row);
        if (errors.length || !row.virtual || row.pack!==spec.id || domainOf(row)!==spec.domain ||
            sourceKind(row)!==spec.source || !row.id.startsWith(spec.prefix)) throw Error('Invalid pack member '+row.id);
        const url=canonicalUrl(row.url);
        ids.add(row.id); urls.add(url);
        const before=row.pricing, beforeTags=row.tags;
        if (!enrich(row)) {
          overlays[row.id]={unavailable:true};
          unavailable++;
          continue;
        }
        available.push(row);
        commonTags ||= new Set(row.tags);
        const overlay={};
        if (row.pricing!==before) overlay.pricing=row.pricing;
        if (row.tags!==beforeTags) overlay.tags=row.tags;
        for (const key of ['pricingEvidence','repositoryHealth','repositoryLicense','linkHealth','relatedRor','cisaKev'])
          if (row[key]) overlay[key]=row[key];
        if (Object.keys(overlay).length) overlays[row.id]=overlay;
        facet.types.add(row.type); facet.pricing.add(row.pricing || 'unknown');
        if (matchesPricing(row,'free-available')) facet.pricing.add('free-available');
        if (row.linkHealth?.status>=200 && row.linkHealth.status<300) facet.quality.add('reachable-link');
        if (row.repositoryHealth?.status==='public') {
          facet.quality.add('public-repo');
          if (!row.repositoryHealth.archived) facet.quality.add('active-repo');
        }
        for (const language of bookLanguages(row.gutenbergSource?.language)) facet.languages.add(language);
        for (const tag of row.tags) facet.tags.add(tag);
        for (const tag of commonTags) if (!row.tags.includes(tag)) commonTags.delete(tag);
      }
      if (buildFilters) filters[spec.id]=createPackFilter(available);
      packs.push({...spec,count:rows.length,visibleCount:available.length,orderBase:order,
        commonTags:[...(commonTags || [])],facets:Object.fromEntries(Object.entries(facet).map(([k,v])=>[k,[...v]]))}); order+=rows.length;
      const report=qualityReport(available);
      addCounts(quality.total,report.total);
      for (const domain of Object.keys(DOMAINS)) addCounts(quality.domains[domain],report.domains[domain]);
      for (const row of available) { count(row); yield row; }
    }
  }
  const catalogCoverage=coverage(scan());
  // Re-read original values only if fingerprints collided. This also catches
  // duplicates among unavailable records, which are still part of the packs.
  function* originals(kind){
    const value=e=>kind==='id'?e.id:canonicalUrl(e.url);
    for(const e of entries)yield value(e);
    for(const spec of registry){
      const rows=JSON.parse(gunzipSync(readFileSync(join(root,'data/indexes',spec.file))).toString('utf8'));
      for(const row of rows)yield value(row);
    }
  }
  ids.verify(originals('id'),'id');
  urls.verify(originals('url'),'URL');
  return {packs,filters,overlays,browseCounts,languageCounts,quality:summarizeQuality(quality),contributions,coverage:catalogCoverage,total:order-unavailable};
}
