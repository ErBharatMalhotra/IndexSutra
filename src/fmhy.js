import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root } from './catalog.js';

const sections = {
  Adblock: ['security','Privacy & Adblocking'], 'Artificial-Intelligence':['ai','Artificial Intelligence'],
  Streaming:['media','Movies & TV'], Music:['media','Music & Podcasts'], Gaming:['gaming','Gaming'],
  Reading:['reading','Books & Reading'], Downloading:['general','Downloading'], Torrenting:['general','Torrenting'],
  Educational:['education','Education'], Mobile:['mobile','Mobile'], Linux:['development','Linux & macOS'],
  'Non-Eng':['education','Non-English'], Misc:['general','Miscellaneous']
};
export function parseWiki(text, page) {
  if (!Object.hasOwn(sections, page)) return [];
  const [domain, title] = sections[page];
  const groups = [];
  let group = null, parent = title;
  const seen = new Set();
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^(#{1,4})\s+(.+)/);
    if (heading) {
      const label = heading[2].replace(/[►▷▸]/g, '').replace(/\*|\x60/g, '').trim().slice(0,100);
      if (heading[1].length === 1) parent = label || title;
      group = { title: heading[1].length === 1 ? parent : parent + ' / ' + label, resources: [] };
      groups.push(group);
      continue;
    }
    if (!/^\s*[-*]\s/.test(line) || /↪|Back to Wiki Index/.test(line)) continue;
    // Only factual link labels and destinations are extracted. Descriptions and notes stay at the source.
    for (const match of line.matchAll(/\[([^\]]{1,100})\]\((https:\/\/[^\s)]+)\)/g)) {
      const [, rawName, rawUrl] = match;
      let url;
      try { url = new URL(rawUrl); } catch { continue; }
      if (url.username || url.password || /(^|\.)(reddit\.com|discord\.gg|x\.com|twitter\.com)$/.test(url.hostname)) continue;
      const name = rawName.replace(/[*\x60]/g,'').trim();
      if (!name || /^(github|discord|note|[0-9]+|x|subreddit)$/i.test(name)) continue;
      const key = url.href;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!group) { group = { title: parent, resources: [] }; groups.push(group); }
      group.resources.push({ id: createHash('sha256').update(key).digest('hex').slice(0,16), name, url: key });
    }
  }
  return groups.filter(g => g.resources.length).map(g => ({
    ...g, domain, source: 'https://github.com/fmhy/FMHY/wiki/' + page
  }));
}
export async function refreshFmhy() {
  const cache = join(root, '.cache');
  const wiki = join(cache, 'fmhy-wiki');
  await mkdir(cache, { recursive: true });
  let exists = false;
  try { await readdir(join(wiki, '.git')); exists = true; } catch {}
  const args = exists ? ['-C', wiki, 'pull', '--ff-only'] :
    ['clone', '--depth', '1', 'https://github.com/fmhy/FMHY.wiki.git', wiki];
  const result = spawnSync('git', args, { encoding: 'utf8', timeout: 120000 });
  if (result.status !== 0) throw Error(result.stderr || 'Wiki refresh failed');
  const groups = [];
  for (const page of Object.keys(sections)) {
    try { groups.push(...parseWiki(await readFile(join(wiki, page + '.md'), 'utf8'), page)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (!groups.length) throw Error('No wiki sections found');
  const revision = spawnSync('git', ['-C',wiki,'rev-parse','HEAD'], { encoding:'utf8' }).stdout.trim();
  const output = { source:'https://github.com/fmhy/FMHY/wiki', revision, refreshedAt:new Date().toISOString(), groups };
  await writeFile(join(cache, 'fmhy-index.json'), JSON.stringify(output));
  return output;
}
