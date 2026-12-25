export const fmhyPages = [
  ['Adblock','Adblock & Privacy'],['Artificial-Intelligence','Artificial Intelligence'],
  ['Streaming','Movies & TV'],['Music','Music & Podcasts'],['Gaming','Gaming'],
  ['Reading','Books & Reading'],['Downloading','Downloading'],['Torrenting','Torrenting'],
  ['Educational','Education'],['Mobile','Mobile'],['Linux','Linux & macOS'],
  ['Non-Eng','Non-English'],['Misc','Miscellaneous'],['Storage','Storage']
];
export function fmhyUrl(page) {
  if (!fmhyPages.some(([slug]) => slug === page)) throw Error('Unknown FMHY page');
  return 'https://raw.githubusercontent.com/wiki/fmhy/FMHY/' + page + '.md';
}
export function parseFmhyLive(markdown, page) {
  fmhyUrl(page);
  const groups=[], seen=new Set();
  let group={title:page,resources:[]}; groups.push(group);
  for (const line of markdown.split(/\r?\n/)) {
    const heading=line.match(/^#{1,4}\s+(.+)/);
    if (heading) {
      group={title:heading[1].replace(/[►▷▸*`]/g,'').trim().slice(0,120),resources:[]};
      groups.push(group); continue;
    }
    if (!/^\s*[-*]\s/.test(line)) continue;
    for (const match of line.matchAll(/\[([^\[\]]{1,100})\]\((https:\/\/[^\s)]+)\)/g)) {
      let url;
      try { url=new URL(match[2]); } catch { continue; }
      if (url.username || url.password || /(^|\.)(reddit\.com|discord\.gg|discord\.com|twitter\.com|x\.com)$/i.test(url.hostname)) continue;
      const name=match[1].replace(/[*`\u2060\u200b]/g,'').trim();
      if (!name || /^(github|discord|subreddit|note|\d+)$/i.test(name) || seen.has(url.href)) continue;
      seen.add(url.href); group.resources.push({name,url:url.href});
    }
  }
  return groups.filter(g => g.resources.length);
}
