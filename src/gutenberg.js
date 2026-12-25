// Project Gutenberg's catalog CSV uses quoted fields, embedded newlines and doubled quotes.
export function* catalogRows(text) {
  let row = [], field = '', quoted = false;
  for (let i=0; i<text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i+1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/,'')); yield row; row = []; field = ''; }
    else field += c;
  }
  if (quoted) throw Error('Unterminated CSV field');
  if (field || row.length) { row.push(field); yield row; }
}

// Classify from the catalog's editorial bookshelves. Fiction remains in reading.
const shelves = [
  ['law', /^Law & Criminology$/i],
  ['agriculture', /^Science - Earth\/Agricultural\/Farming$|^Agriculture$/i],
  ['food', /^Cooking & Drinking$|^Nutrition$/i],
  ['health', /^Health & Medicine$|^Drugs\/Alcohol\/Pharmacology$|^Psychiatry\/Psychology$/i],
  ['environment', /^Environmental Issues$|^Nature\/Gardening\/Animals$/i],
  ['engineering', /^Engineering & Technology$|^Architecture$/i],
  ['development', /^Computer(?:s| Science| & Technology)?$|^Programming$/i],
  ['science', /^Science - (?!Earth\/Agricultural)|^Mathematics$/i],
  ['education', /^Teaching & Education$/i],
  ['finance', /^Economics$|^Finance$/i],
  ['business', /^Business\/Management$/i],
  ['government', /^Politics$|^Political Science$/i],
  ['languages', /^Language & Communication$/i],
  ['sports', /^Sports\/Hobbies$/i],
  ['arts', /^Art$|^Music$/i],
  ['media', /^Journalism\/Media\/Writing$|^Plays\/Films\/Dramas$/i],
  ['history', /^History(?: - |$)|^Archaeology & Anthropology$|^Biographies$/i],
  ['travel', /^Travel Writing$/i]
];
export function bookDomain(bookshelves) {
  const labels = String(bookshelves || '').split(';').map(s => s.trim())
    .filter(s => s.startsWith('Category: ')).map(s => s.slice(10));
  // A novel about history is still a literary work.
  if (labels.some(s => /^(Novels|Historical Novels|Science-Fiction & Fantasy|Short Stories|Poetry|Adventure|Romance|.* Literature)$/i.test(s)))
    return 'reading';
  for (const [domain, pattern] of shelves) if (labels.some(s => pattern.test(s))) return domain;
  return 'reading';
}
export function bookLanguages(value) {
  return [...new Set(String(value || '').toLowerCase().split(/[;,]/).map(s => s.trim())
    .filter(s => /^[a-z]{2,3}$/.test(s)))];
}
