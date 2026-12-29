import { packMayMatch } from './pack-filter.js';
import { packSearchRow, wholePackMatches } from './pack-search.js';
import { matchesFilters } from './search-filter.js';
import { rankResults } from './search-ranking.js';

let active, metadata, last;
async function json(url, signal, gzip=false) {
  const response=await fetch(url,{signal});
  if (!response.ok) throw Error('Catalog request failed ('+response.status+')');
  if (!gzip) return response.json();
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
function merge(best, rows, q, limit) {
  return rankResults([...best,...rows].sort((a,b)=>a.order-b.order),q).slice(0,limit);
}
async function search(filters, limit, signal, progress) {
  metadata ||= Promise.all([json('./data/packs.json'),json('./data/pack-filters.json.gz',undefined,true),
    json('./data/pack-overlays.json.gz',undefined,true)])
    .catch(error=>{metadata=null;throw error;});
  const [packs,blooms,overlays]=await metadata;
  const key=JSON.stringify(filters), cap=Math.max(120,limit);
  if (last?.key===key && last.capacity>=limit) return {total:last.total,rows:last.rows.slice(0,limit)};
  let best=[],total=0;
  function consume(rows) {
    const matches=rows.filter(row=>matchesFilters(row,filters));
    total+=matches.length;
    if (matches.length) best=merge(best,matches,filters.q,cap);
  }
  const domains=filters.domain ? [filters.domain] : self.catalogDomains;
  const matching=packs.filter(p=>(!filters.domain || p.domain===filters.domain) &&
    (!filters.source || p.source===filters.source) &&
    (!p.facets || ((!filters.type || p.facets.types.includes(filters.type)) &&
      (!filters.pricing || p.facets.pricing.includes(filters.pricing)) &&
      (!filters.quality || p.facets.quality.includes(filters.quality)) &&
      (!filters.language || p.facets.languages.includes(filters.language)) &&
      (!filters.tag || p.facets.tags.includes(filters.tag)))) &&
    packMayMatch(blooms[p.id],filters.q));
  const steps=domains.length+matching.length; let done=0;
  // Static shards contain the non-packed search projection.
  for (let i=0;i<domains.length;i+=3) {
    const shards=await Promise.all(domains.slice(i,i+3).map(d=>json('./data/search/'+d+'.json.gz',signal,true)));
    for (const rows of shards) consume(rows);
    done+=shards.length; progress(done,steps);
  }
  for (let i=0;i<matching.length;i+=2) {
    const batch=matching.slice(i,i+2);
    const shards=await Promise.all(batch.map(p=>best.length>=cap && wholePackMatches(p,filters)
      ? null : json(p.url,signal,true)));
    for (let j=0;j<batch.length;j++) {
      const pack=batch[j], rows=shards[j];
      if (rows===null) { total+=pack.visibleCount ?? pack.count; continue; }
      if (!Array.isArray(rows) || rows.length!==pack.count) throw Error('Invalid catalog pack '+pack.id);
      consume(rows.flatMap((row,index)=>overlays[row.id]?.unavailable ? [] :
        [packSearchRow({...row,...overlays[row.id]},pack,index)]));
    }
    done+=shards.length; progress(done,steps);
  }
  if (signal.aborted) throw new DOMException('Aborted','AbortError');
  last={key,capacity:cap,total,rows:best};
  return {total,rows:best.slice(0,limit)};
}
async function lookup(item, signal) {
  const [packs,blooms]=await Promise.all([json('./data/packs.json',signal),json('./data/pack-filters.json.gz',signal,true)]);
  const same=row=>row.id===item.id || row.url?.replace(/\/$/,'')===item.url.replace(/\/$/,'');
  for (const domain of self.catalogDomains) {
    if ((await json('./data/search/'+domain+'.json.gz',signal,true)).some(same)) return true;
  }
  for (const pack of packs) {
    if (!packMayMatch(blooms[pack.id],item.id) &&
        !packMayMatch(blooms[pack.id],item.url.replace(/\/$/,''))) continue;
    if ((await json(pack.url,signal,true)).some(same)) return true;
  }
  return false;
}
self.onmessage=async ({data})=>{
  if (data.domains) { self.catalogDomains=data.domains; return; }
  active?.abort();
  const controller=new AbortController(); active=controller;
  try {
    const result=data.lookup ? {exists:await lookup(data.lookup,controller.signal)} :
      await search(data.filters,data.limit,controller.signal,(done,total)=>self.postMessage({id:data.id,progress:{done,total}}));
    if (!controller.signal.aborted) self.postMessage({id:data.id,...result});
  } catch (error) {
    if (!controller.signal.aborted) self.postMessage({id:data.id,error:error.message});
  }
};
