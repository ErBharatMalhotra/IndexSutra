import { searchableText } from './pack-filter.js';
import { matchesPricing } from './pricing-filter.js';
export function matchesFilters(e, f={}) {
  if (f.domain && (e.domain || 'ai')!==f.domain || f.type && e.type!==f.type ||
      f.source && e.sourceKind!==f.source || f.tag && !e.tags?.includes(f.tag) ||
      f.language && !e.languages?.includes(f.language) || !matchesPricing(e,f.pricing)) return false;
  if (f.quality==='reachable-link' && !(e.linkHealth?.status>=200 && e.linkHealth.status<300)) return false;
  if (f.quality && f.quality!=='reachable-link' &&
      !(e.repositoryHealth?.status==='public' && (f.quality!=='active-repo' || !e.repositoryHealth.archived))) return false;
  const words=String(f.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text=searchableText(e);
  return words.every(word=>text.includes(word));
}
