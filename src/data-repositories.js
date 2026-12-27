import { createHash } from 'node:crypto';

export function repositoryForDomain(repositories,domain) {
  const matches=repositories.filter(r=>r.domains.includes(domain));
  if (matches.length!==1) throw Error('Expected one data repository for '+domain);
  return matches[0];
}
export function validateRepositories(repositories,domains) {
  if (!Array.isArray(repositories) || !repositories.length) throw Error('Missing data repositories');
  const names=new Set();
  for (const r of repositories) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(r.repository) || !/^[a-f0-9]{40}$/.test(r.revision) ||
        !Array.isArray(r.domains) || names.has(r.repository)) throw Error('Invalid data repository');
    names.add(r.repository);
    if (r.domains.some(d=>!domains.includes(d))) throw Error('Unknown repository domain');
  }
  for (const domain of domains) repositoryForDomain(repositories,domain);
}
export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}
export function packUrl(repository,filename) {
  if (!/^[a-z0-9-]+\.json\.gz$/.test(filename)) throw Error('Invalid pack filename');
  return 'https://raw.githubusercontent.com/'+repository.repository+'/'+repository.revision+'/packs/'+filename;
}
