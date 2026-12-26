import { createHash } from 'node:crypto';
export const normalizeSubject=value => String(value || '').toLowerCase().replace(/[_\s]+/g,' ').trim();
export function subjectMap(config) {
  const map=new Map();
  for (const [domain,subjects] of Object.entries(config)) for (const subject of subjects) {
    const key=normalizeSubject(subject);
    if (!map.has(key)) map.set(key,domain);
  }
  return map;
}
export function dumpWork(work, subjects, dumpDate, preferredDomain) {
  const key=String(work?.key || '').match(/^\/works\/(OL\d+W)$/)?.[1];
  const title=String(work?.title || '').replace(/\s+/g,' ').trim();
  if (!key || title.length<3 || title.length>500 || !Array.isArray(work.subjects)) return null;
  const matches=work.subjects.map(normalizeSubject).filter(s => subjects.has(s))
    .sort((a,b) => b.length-a.length || a.localeCompare(b));
  if (!matches.length) return null;
  const subject=matches.find(s => subjects.get(s)===preferredDomain) || matches[0];
  const domain=subjects.get(subject);
  const authors=(Array.isArray(work.authors) ? work.authors : [])
    .map(a => a?.author?.key).filter(k => /^\/authors\/OL\d+A$/.test(k || '')).slice(0,3);
  if (!authors.length) return null;
  const url='https://openlibrary.org/works/'+key;
  return {id:'olwork-'+domain+'-'+key.toLowerCase(),name:title,type:'book',domain,
    virtual:true,pack:'olwork-'+domain,summary:('Open Library work · '+subject).slice(0,240),
    url,source:url,tags:[domain,'open-library','book'],pricing:'unknown',reviewedAt:null,
    openLibraryDumpSource:{work:key,subject,authorKeys:authors,dumpDate}};
}
export function workRank(key) {
  return createHash('sha256').update(key).digest().readUInt32BE(0);
}
// Keep the smallest deterministic ranks without retaining the entire dump.
export class RankedWorks {
  constructor(limit) { this.limit=limit; this.heap=[]; }
  add(row) {
    const node={row,rank:workRank(row.openLibraryDumpSource.work)};
    const h=this.heap;
    if (h.length<this.limit) {
      h.push(node);
      for (let i=h.length-1;i>0;) {
        const p=(i-1)>>1;
        if (h[p].rank>=h[i].rank) break;
        [h[p],h[i]]=[h[i],h[p]]; i=p;
      }
    } else if (node.rank<h[0].rank) {
      h[0]=node;
      for (let i=0;;) {
        let j=i, l=i*2+1, r=l+1;
        if (l<h.length && h[l].rank>h[j].rank) j=l;
        if (r<h.length && h[r].rank>h[j].rank) j=r;
        if (j===i) break;
        [h[i],h[j]]=[h[j],h[i]]; i=j;
      }
    }
  }
  rows() { return this.heap.map(n => n.row).sort((a,b) => a.id.localeCompare(b.id)); }
}
