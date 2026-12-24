import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { root, loadCatalog, canonicalUrl, DOMAINS } from '../src/catalog.js';

const upstream = 'https://github.com/awesome-selfhosted/awesome-selfhosted-data.git';
const cache = join(root,'.cache','selfhosted-data');
const git = args => execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:180000}).trim();
await mkdir(join(root,'.cache'),{recursive:true});
let exists = false;
try { await readdir(join(cache,'.git')); exists = true; } catch {}
if (!exists) {
  git(['clone','--depth','1','--filter=blob:none','--sparse',upstream,cache]);
  git(['-C',cache,'sparse-checkout','set','software']);
} else {
  if (git(['-C',cache,'remote','get-url','origin']) !== upstream) throw Error('Unexpected cache origin');
  git(['-C',cache,'pull','--ff-only']);
}
const revision = git(['-C',cache,'rev-parse','HEAD']);
if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Invalid source revision');
const license = await readFile(join(cache,'LICENSE'),'utf8');
if (!license.includes('Creative Commons Attribution-ShareAlike 3.0 Unported')) throw Error('Source license changed');
const authors = await readFile(join(cache,'AUTHORS'),'utf8');
const existing = new Set((await loadCatalog({includeUnavailable:true,excludeIndexes:['selfhosted.json','wikidata.json',
  ...Object.keys(DOMAINS).map(d => 'papers-'+d+'.json')]})).map(e => canonicalUrl(e.url)));
const rules = [
  ['ai',/artificial intelligence|machine learning|\bai\b/i],
  ['health',/health|fitness|medical|medicine/i], ['finance',/finance|budgeting|accounting|money/i],
  ['law',/legal|legislation|law management/i], ['environment',/climate|environment|ecology/i],
  ['travel',/travel|tourism/i], ['food',/recipe|cooking|meal|food/i],
  ['agriculture',/agriculture|farming|crop/i], ['sports',/sports|fitness training/i],
  ['arts',/art gallery|cultural heritage|museum/i], ['history',/historical records/i],
  ['government',/government|civic/i], ['languages',/language learning|translation/i],
  ['engineering',/engineering|cad design/i], ['energy',/energy|electricity/i],
  ['transport',/transport|transit/i],
  ['security',/security|privacy|password|authentication|identity|firewall|audit/i],
  ['development',/software development|source code|version control|continuous integration|\bide\b/i],
  ['data',/database|data management|analytics|data processing/i],
  ['education',/learning|courses|education|teaching/i],
  ['reading',/e-books|reading|digital library|bibliograph/i],
  ['gaming',/games|gaming/i], ['design',/design|graphics|illustration/i],
  ['media',/media|audio|video|music|photo|streaming/i],
  ['business',/money|finance|commerce|customer relationship|inventory|accounting|resource planning/i],
  ['productivity',/task management|note-taking|calendar|knowledge management|office|project management/i],
  ['lifestyle',/lifestyle/i],
  ['science',/science|research|scientific/i], ['mobile',/mobile|android|ios/i],
  ['infrastructure',/hosting|network|server|storage|cloud|automation|monitoring/i]
];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
const files = (await readdir(join(cache,'software'))).filter(f => f.endsWith('.yml')).sort();
const records = [];
for (const file of files) {
  const item = parse(await readFile(join(cache,'software',file),'utf8'),{maxAliasCount:0});
  if (!item || typeof item.name !== 'string' || typeof item.description !== 'string') continue;
  let url;
  for (const candidate of [item.website_url,item.source_code_url]) {
    try { const u = new URL(candidate); if (u.protocol === 'https:' && !u.username && !u.password) { url = canonicalUrl(u.href); break; } } catch {}
  }
  if (!url || existing.has(url)) continue;
  const tags = Array.isArray(item.tags) ? item.tags.filter(t => typeof t === 'string') : [];
  const domain = rules.find(([,pattern]) => tags.some(t => pattern.test(t)))?.[0] || 'infrastructure';
  const name = item.name.trim().slice(0,100), summary = item.description.replace(/\s+/g,' ').trim().slice(0,240);
  if (!name || !summary) continue;
  existing.add(url);
  const source = 'https://github.com/awesome-selfhosted/awesome-selfhosted-data/blob/'+revision+'/software/'+encodeURIComponent(file);
  records.push({id:'selfhosted-'+createHash('sha256').update(url).digest('hex').slice(0,20),
    type:'software',domain,name,summary,url,source,
    tags:[...new Set([domain,'self-hosted',...tags.map(slug).filter(Boolean).slice(0,5)])],
    pricing:'unknown',reviewedAt:null,selfhostedSource:true,
    curatedSource:{repo:'awesome-selfhosted/awesome-selfhosted-data',revision,section:tags.join(' / ').slice(0,200),
      license:'CC-BY-SA-3.0'}});
}
if (records.length < 100) throw Error('Unexpectedly small self-hosted import');
await writeFile(join(root,'data/indexes/selfhosted.json'),JSON.stringify(records,null,2)+'\n');
await writeFile(join(root,'third-party/selfhosted-LICENSE.txt'),license);
await writeFile(join(root,'third-party/selfhosted-AUTHORS.txt'),authors);
await writeFile(join(root,'data/selfhosted-manifest.json'),JSON.stringify({
  source:upstream,revision,license:'CC-BY-SA-3.0',count:records.length,
  changes:'Selected HTTPS links, normalized metadata, assigned domains and deduplicated. Adapted data is distributed under CC BY-SA 3.0.'
},null,2)+'\n');
console.log('Imported '+records.length+' structured self-hosted resources');
