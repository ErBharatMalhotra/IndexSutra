import { writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, loadCatalog } from '../src/catalog.js';

const token = process.env.GITHUB_TOKEN || spawnSync('gh',['auth','token'],{encoding:'utf8'}).stdout?.trim();
if (!token) throw Error('Set GITHUB_TOKEN or sign in with gh');
const allowed = new Set(['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','MPL-2.0',
  'GPL-2.0','GPL-3.0','AGPL-3.0','LGPL-2.1','LGPL-3.0','Unlicense','0BSD','CC0-1.0']);
const types = new Set(['tool','agent','mcp','skill','framework','plugin','project','software']);
const entries = (await loadCatalog({select:e=>types.has(e.type)})).filter(e=>e.pricing==='unknown');
const targets = [];
for (const e of entries) {
  const u = new URL(e.url);
  const parts = u.pathname.split('/').filter(Boolean);
  if (u.hostname === 'github.com' && parts.length === 2 && parts.every(p => /^[\w.-]+$/.test(p)))
    targets.push({ entry:e, owner:parts[0], name:parts[1] });
}
const path = join(root,'data','repository-licenses.json');
let evidence = {};
try { evidence = JSON.parse(await readFile(path,'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
let checked = 0;
for (let i=0;i<targets.length;i+=40) {
  const batch = targets.slice(i,i+40);
  const fields = batch.map((t,j) => 'r'+j+':repository(owner:'+JSON.stringify(t.owner)+',name:'+JSON.stringify(t.name)+'){isPrivate nameWithOwner licenseInfo{spdxId}}').join(' ');
  const res = await fetch('https://api.github.com/graphql', { method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json', 'User-Agent':'IndexSutra-license-audit' },
    body:JSON.stringify({query:'query {'+fields+'}'}), signal:AbortSignal.timeout(30000) });
  if (!res.ok) throw Error('GitHub license audit HTTP '+res.status);
  const body = await res.json();
  if (!body.data) throw Error('GitHub license audit returned no data');
  batch.forEach((t,j) => {
    const repo = body.data['r'+j], license = repo?.licenseInfo?.spdxId;
    if (!repo || repo.isPrivate || !allowed.has(license)) return;
    evidence[t.entry.id] = { url:t.entry.url, license, checkedAt:new Date().toISOString().slice(0,10),
      source:'https://api.github.com/repos/'+repo.nameWithOwner };
    checked++;
  });
}
if (process.argv.includes('--save')) await writeFile(path,JSON.stringify(evidence,null,2)+'\n');
console.log('Confirmed '+checked+' public repository licenses from '+targets.length+' candidates.');
