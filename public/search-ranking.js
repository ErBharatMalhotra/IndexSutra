import { resourceIdentifiers } from './resource-identifiers.js';
import { normalizeSearch } from './search-normalize.js';
const normalize = value => normalizeSearch(value).trim().replace(/\s+/g,' ');
export function rankResults(entries, query) {
  const phrase = normalize(query);
  if (!phrase) return entries;
  const words = phrase.split(' ');
  function score(entry) {
    if ([entry.id,...resourceIdentifiers(entry)].some(id => normalize(id)===phrase)) return 1200;
    const title = normalize(entry.name);
    let points = title === phrase ? 1000 : title.startsWith(phrase) ? 500 : title.includes(phrase) ? 250 : 0;
    for (const word of words) {
      if (title.includes(word)) points += 20;
      else if (normalize(entry.summary).includes(word)) points += 2;
    }
    return points;
  }
  // Stable ordering preserves the catalog's evidence ordering for equal scores.
  return entries.map(entry => ({entry,points:score(entry)}))
    .sort((a,b) => b.points-a.points).map(item => item.entry);
}
