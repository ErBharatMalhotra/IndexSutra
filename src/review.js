import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, canonicalUrl, validateResource } from './catalog.js';

export function candidateId(url) {
  return 'discovered-' + createHash('sha256').update(canonicalUrl(url)).digest('hex').slice(0,16);
}
export function candidateResource(c) {
  const url = new URL(c.url);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || !/^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)) throw Error('Expected a GitHub repository URL');
  const resource = { id: candidateId(c.url), type: c.suggestedType, domain: c.suggestedDomain,
    name: String(c.name || '').trim().slice(0,80),
    summary: String(c.summary || '').trim().slice(0,240) || 'GitHub repository discovered through topic search.',
    url: canonicalUrl(c.url), source: canonicalUrl(c.url), tags: ['github','discovered',c.suggestedDomain || 'general'],
    pricing:'unknown', reviewedAt:null };
  const errors = validateResource(resource);
  if (errors.length) throw Error(errors.join(', '));
  return resource;
}
export async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}
export async function writeProposal(resource) {
  const path = join(root,'data','resources',resource.id + '.json');
  await writeFile(path, JSON.stringify(resource,null,2) + '\n', { flag:'wx' });
}
export async function saveDecision(id, decision, reason = '') {
  const path = join(root,'data','review-decisions.json');
  const decisions = await readJson(path,{});
  decisions[id] = { decision, reason: String(reason).slice(0,240), date:new Date().toISOString().slice(0,10) };
  await writeFile(path, JSON.stringify(decisions,null,2) + '\n');
}

export async function writeJson(path, value) {
  await writeFile(path, JSON.stringify(value,null,2) + '\n');
}
