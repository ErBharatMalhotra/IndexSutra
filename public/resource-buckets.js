export function resourceBucket(id) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 2);
}
export const isVirtualResource = entry => entry.virtual === true;
