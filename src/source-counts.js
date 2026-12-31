// Manifests describe raw indexed rows, before visibility and availability filters.
export function assertSourceCounts(packs,expected){
 const counts=new Map();
 for(const p of packs)counts.set(p.source,(counts.get(p.source)||0)+p.count);
 for(const [source,manifest] of Object.entries(expected)){
  if(!Number.isSafeInteger(manifest.indexed) || counts.get(source)!==manifest.indexed)
   throw Error('Source count mismatch for '+source+': registered '+(counts.get(source)||0)+' / expected '+manifest.indexed);
 }
}
