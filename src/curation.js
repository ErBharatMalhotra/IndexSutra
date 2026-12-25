import { createHash } from 'node:crypto';
import { canonicalUrl, DOMAINS, TYPES } from './catalog.js';

const excludedHosts = /(^|\.)(img\.shields\.io|shields\.io|badge\.fury\.io|badgen\.net|raw\.githubusercontent\.com)$/i;
export function parseCurated(markdown, source, revision) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(source.repo) || !/^[a-f0-9]{40}$/.test(revision) ||
      !Object.hasOwn(DOMAINS, source.domain) || !TYPES.includes(source.type)) throw Error('Invalid curated source');
  const records = [], seen = new Set(), headings = [];
  let scope = !source.section;
  const lines = markdown.split(/\r?\n/);
  let course = '', courseDescription = '';
  const usedCourses = new Set();
  for (let line of lines) {
    if (source.format === 'resource-table' && line.includes('|')) {
      const cells=line.split('|').map(c => c.trim()).filter(Boolean);
      if (cells.length<2 || cells.every(c => /^[:\- ]+$/.test(c))) continue;
      const links=[...line.matchAll(/\[([^\[\]\n]+)\]\((https:\/\/[^\s)]+)\)/g)]
        .filter(m => !/\.(svg|png|gif|pdf)$/i.test(m[2]) && !/license|badge/i.test(m[1]));
      if (!links.length) continue;
      const chosen=links.find(m => /github\.com|huggingface\.co/.test(m[2])) || links[0];
      const first=cells.find(c => !/^\d+$/.test(c)) || '';
      const title=first.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/<[^>]+>|[*`]/g,'').trim();
      if (!title || title.length>100 || /^(name|title|resource|dataset|paper)$/i.test(title)) continue;
      line='- [' + title + '](' + chosen[2] + ')';
    }
    if (source.format === 'course-blocks') {
      const title = line.match(/^##\s+(.+)/);
      if (title) { course = title[1].trim(); courseDescription = ''; continue; }
      if (course && !courseDescription && /^[A-Z]/.test(line.trim())) courseDescription = line.trim().slice(0,200);
      const link = line.match(/^\s*>?\s*[^\[]*\[(?:Link to Course|Course Website|Link to Lectures|Lecture Videos)[^\]]*\]\((https:\/\/[^\s)]+)\)/i);
      if (!course || !link || usedCourses.has(course)) continue;
      usedCourses.add(course);
      line = '- [' + course + '](' + link[1] + ') ' + courseDescription;
    } else if (source.format === 'rst') {
      const item = line.match(/^\*\s+\|OK_ICON\|\s+`(.+?)\s+<(https:\/\/[^>]+)>`_/);
      if (!item) continue;
      const [name, ...description] = item[1].split(' - ');
      line = '- [' + name + '](' + item[2] + ') ' + description.join(' - ');
    } else if (source.table && /^\s*\|/.test(line)) {
      const cells = line.split('|').slice(1,-1).map(x => x.trim());
      const link = cells.join(' ').match(/(?<!!)\[([^\[\]\n]{2,100})\]\((https:\/\/[^\s)]+)\)/);
      if (!link) continue;
      let label = link[1];
      if (/^(link|go!|visit|website|docs|repo)$/i.test(label)) {
        label = cells[0].replace(/<[^>]+>/g,'').trim();
      }
      if (!label || label.length > 100) continue;
      line = '- [' + label + '](' + link[2] + ') ' + cells.filter(c => c && !c.includes('](')).slice(0,2).join(' ');
    }
    const heading = line.match(/^(#{1,6})\s+(.+)/);
    if (heading) {
      const level = heading[1].length;
      const title = heading[2].replace(/<[^>]+>/g, '').replace(/[*`]/g, '').trim().slice(0,100);
      headings.length = level - 1;
      headings[level-1] = title;
      if (source.section && level <= 2) scope = title.toLowerCase() === source.section.toLowerCase();
      continue;
    }
    if (!scope || !/^\s*[-*+]\s+/.test(line)) continue;
    const match = /(?<!!)\[([^\[\]\n]{2,100})\]\((https:\/\/[^\s)]+)\)/.exec(line);
    if (!match) continue;
    const name = match[1].replace(/[*`]/g,'').trim();
    if (/[<>!\[\]]/.test(name) || !/[\p{L}\p{N}]/u.test(name) ||
        /^(github|website|docs|documentation|demo|link|readme|here|source|discord)$/i.test(name)) continue;
    let url;
    try { url = new URL(match[2]); } catch { continue; }
    if (url.username || url.password || excludedHosts.test(url.hostname) ||
        /\.(svg|png|jpe?g|gif|webp|zip|exe|pdf)$/i.test(url.pathname) ||
        /(^|\.)(discord\.gg|twitter\.com|x\.com|yadi\.sk)$/i.test(url.hostname) ||
        (url.hostname === 'github.com' && /\/(issues|pull|discussions|commit|actions)\//i.test(url.pathname)) ||
        (url.hostname === 'github.com' && ('/'+url.pathname.split('/').filter(Boolean).slice(0,2).join('/')).toLowerCase() === '/'+source.repo.toLowerCase())) continue;
    const key = canonicalUrl(url.href);
    if (seen.has(key)) continue;
    seen.add(key);
    const section = headings.filter(Boolean).slice(-1)[0] || source.repo;
    const tail = line.slice(match.index + match[0].length).replace(/^[*\s:–-]+/, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/<[^>]+>/g,'').replace(/[*`]/g,'').trim();
    const summary = tail.length >= 18 && tail.length <= 220 ? tail :
      'Listed in ' + source.repo + ' under ' + section + '.';
    let type = source.type;
    if (['reference','tool','book','course'].includes(type)) {
      if (/\b(books|textbooks)\b/i.test(section)) type = 'book';
      else if (/\b(courses|tutorials|lectures)\b/i.test(section)) type = 'course';
      else if (/\b(tools|apps|libraries|software|frameworks)\b/i.test(section)) type = 'software';
      else if (type !== 'reference' && !/\b(productivity|tools|courses|books)\b/i.test(section)) type = 'reference';
    }
    records.push({
      id:'curated-' + createHash('sha256').update(key).digest('hex').slice(0,20),
      type, domain:source.domain, ...(source.virtual ? {virtual:true} : {}), name, summary, url:key,
      source:'https://github.com/' + source.repo + '/blob/' + revision + '/' + (source.readmePath || 'README.md'),
      tags:[source.domain, 'community-curated'], pricing:'unknown', reviewedAt:null,
      curatedSource:{repo:source.repo, revision, section, license:source.license}
    });
  }
  return records;
}
