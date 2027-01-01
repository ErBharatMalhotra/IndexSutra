// Resolve shared prefixes using the same partition rules as the importers.
import {resourceBucket} from './resource-buckets.js';
export function packForResource(id, packs) {
  const nga=/^nga-art-(\d{1,9})$/.exec(id);
  if(nga) return packs.find(p=>p.id==='nga-artworks-'+resourceBucket(nga[1])[0]);
  const nrhp=/^nrhp-property-([a-z0-9]{6,16})$/.exec(id);
  if(nrhp) return packs.find(p=>p.id==='nrhp-'+resourceBucket(nrhp[1])[0]);
  const mesh=/^mesh-c(\d+)$/.exec(id);
  if (mesh) return packs.find(p=>p.id==='mesh-supp-'+(Number(mesh[1])%12));
  const protein=/^uniprot-([a-z0-9]{6,10})$/.exec(id);
  if (protein) {
    let hash=2166136261;
    for (const c of protein[1].toUpperCase()) hash=Math.imul(hash^c.charCodeAt(0),16777619);
    return packs.find(p=>p.id==='uniprot-'+((hash>>>0)%16));
  }
  const candidates=packs.filter(p=>id.startsWith(p.prefix)).sort((a,b)=>b.prefix.length-a.prefix.length);
  if (!candidates.length) return undefined;
  if (candidates[1]?.prefix.length===candidates[0].prefix.length)
    return candidates.find(p=>p.prefix.length===candidates[0].prefix.length && p.resourceIds?.includes(id));
  return candidates[0];
}
