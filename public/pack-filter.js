import { resourceIdentifiers } from './resource-identifiers.js';
import { normalizeSearch } from './search-normalize.js';
// A negative result is definitive for the indexed lowercase substring text.
function hashes(gram, size) {
  let a=2166136261, b=5381;
  for (let i=0;i<gram.length;i++) {
    const c=gram.charCodeAt(i);
    a=Math.imul(a ^ c,16777619);
    b=Math.imul(b,33) ^ c;
  }
  return [(a >>> 0) % size, (b >>> 0) % size, ((a ^ b ^ (a >>> 13)) >>> 0) % size];
}
function grams(text) {
  const out=[];
  for (let i=0;i+3<=text.length;i++) out.push(text.slice(i,i+3));
  return out;
}
export function searchableText(e) {
  return normalizeSearch([e.name,e.summary,e.id,e.type,e.domain || 'ai',e.curatedSource?.section,...resourceIdentifiers(e),
    ...(e.tags || []),...(e.aliases || [])].map(v=>v ?? '').join(' '));
}
export function createPackFilter(entries) {
  const unique=new Set();
  // URLs are included for duplicate checks. Search still matches only searchableText.
  for (const e of entries) for (const gram of grams(searchableText(e)+' '+normalizeSearch(e.url))) unique.add(gram);
  // Ten bits per trigram keeps the static index compact. Readers derive the
  // bit count from the encoded filter, so older filters remain compatible.
  const size=Math.max(64,Math.ceil(unique.size*10/8)*8), bytes=new Uint8Array(size/8);
  for (const gram of unique) for (const bit of hashes(gram,size)) bytes[bit >>> 3] |= 1 << (bit & 7);
  // Keep the wire format independent of Node's Buffer.
  let binary='';
  for (let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
export function packMayMatch(encoded, query) {
  if (!encoded) return true;
  const words=normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  const required=words.flatMap(grams);
  if (!required.length) return true;
  const binary=atob(encoded), size=binary.length*8;
  return required.every(gram => hashes(gram,size).every(bit =>
    (binary.charCodeAt(bit >>> 3) & (1 << (bit & 7))) !== 0));
}
