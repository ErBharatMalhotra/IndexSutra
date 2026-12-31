// Fold Latin accents for discovery while preserving marks in other scripts.
export function normalizeSearch(value) {
  const text=String(value ?? '');
  if (/^[\x00-\x7f]*$/.test(text)) return text.toLowerCase();
  return text.normalize('NFKD').toLowerCase()
    .replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC');
}
