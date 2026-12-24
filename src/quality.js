const reserved = new Set(['orgs','users','topics','search','marketplace','features','sponsors','collections','apps','about','enterprise','login','settings']);
// Repository metadata proves repository visibility, not that a subpath exists.
export function githubRepository(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.hostname !== 'github.com') return null;
  const [owner,name] = url.pathname.split('/').filter(Boolean);
  if (!owner || !name || reserved.has(owner.toLowerCase()) ||
      !/^[a-z0-9_.-]+$/i.test(owner) || !/^[a-z0-9_.-]+$/i.test(name)) return null;
  return (owner + '/' + name.replace(/\.git$/i,'')).toLowerCase();
}
// Evidence ordering only. This does not evaluate a project's security or usefulness.
export function evidenceRank(entry) {
  let rank = entry.reviewedAt ? 2 : 0;
  if (entry.curatedSource || entry.wikidataSource) rank += 1;
  if (entry.repositoryHealth?.status === 'public') rank += entry.repositoryHealth.archived ? -1 : 2;
  if (entry.linkHealth?.status >= 200 && entry.linkHealth.status < 300) rank += 3;
  if ([404,410].includes(entry.linkHealth?.status)) rank -= 5;
  return rank;
}
