export function parseIssueResource(body) {
  const text = String(body || '');
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const start = candidate.indexOf('{'), end = candidate.lastIndexOf('}');
  if (start < 0 || end < start) throw Error('Issue must include a JSON resource');
  const resource = JSON.parse(candidate.slice(start, end + 1));
  if (!resource || typeof resource !== 'object' || Array.isArray(resource)) throw Error('Expected a resource object');
  return resource;
}
export function issueContributor(issue) {
  const login=issue?.user?.login;
  return typeof login==='string' && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(login)
    ? login : null;
}
