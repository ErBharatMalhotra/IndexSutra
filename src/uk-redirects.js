const uuid = /([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/;
export function createUkRedirects(previousRows, nextRows, existing = {}) {
  const next = new Map(nextRows.map(row => [row.ukDataSource.id, row.id]));
  const aliases = new Set([...previousRows.map(row => row.id), ...Object.keys(existing)]);
  const redirects = {};
  for (const id of aliases) {
    const target = next.get(id.match(uuid)?.[1]);
    if (target && target !== id) redirects[id] = target;
  }
  return redirects;
}
