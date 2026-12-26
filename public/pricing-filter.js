export const PRICING_OPTIONS = ['free-available','free','freemium','paid','unknown'];
// A free-to-read list is not evidence that its linked products are free.
export function matchesPricing(entry, filter) {
  if (!filter) return true;
  if (filter === 'free-available') return ['free','freemium'].includes(entry.pricing) &&
    entry.pricingEvidence?.scope !== 'list-access';
  return (entry.pricing || 'unknown') === filter;
}
