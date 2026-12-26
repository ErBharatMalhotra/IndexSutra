import { createHash } from 'node:crypto';
const sections={
  devel:'development',libdevel:'development',libs:'development',python:'development',perl:'development',
  rust:'development',golang:'development',haskell:'development',javascript:'development',java:'development',
  ruby:'development',ocaml:'development',php:'development',lisp:'development',interpreters:'development',
  web:'development',vcs:'development',debug:'development','cli-mono':'development',introspection:'development',
  admin:'infrastructure',net:'infrastructure',httpd:'infrastructure',kernel:'infrastructure',x11:'infrastructure',
  gnome:'infrastructure',kde:'infrastructure',xfce:'infrastructure',gnustep:'infrastructure',
  database:'data',games:'gaming',education:'education',science:'science',math:'science','gnu-r':'science',
  graphics:'design',fonts:'design',sound:'media',video:'media',news:'media',medical:'health',
  electronics:'engineering',embedded:'mobile',hamradio:'engineering',editors:'productivity',
  text:'productivity',utils:'productivity',shells:'productivity',doc:'education',tex:'education',
  localization:'languages',mail:'productivity',comm:'infrastructure'
};
const rules=[
  [/\b(machine learning|neural networks?|deep learning|large language models?|artificial intelligence)\b/i,'ai'],
  [/\b(cybersecurity|cryptography|privacy|authentication)\b/i,'security'],
  [/\b(bioinformatics|genomics|molecular biology)\b/i,'biology'],
  [/\b(astronomy|astrophysics)\b/i,'astronomy'],
  [/\b(geographic information|geospatial|cartography)\b/i,'geography'],
  [/\b(climate science|ecology|environmental science)\b/i,'environment'],
  [/\b(geology|geophysics)\b/i,'geology']
];
export function parseDebianStanza(stanza) {
  const fields={};
  for (const line of stanza.split('\n')) {
    const match=line.match(/^([A-Za-z0-9-]+):\s*(.*)$/);
    if (match) fields[match[1]]=match[2].trim();
  }
  return fields;
}
export function debianPackage(fields, suite='trixie', existingDomain) {
  const name=fields.Package, version=fields.Version, arch=fields.Architecture;
  const section=String(fields.Section || '').split('/').at(-1);
  const description=String(fields.Description || '').trim();
  if (!/^[a-z0-9][a-z0-9+.-]+$/.test(name || '') || !version || !['amd64','all'].includes(arch) ||
      !section || !description || section==='debug' || section==='oldlibs' ||
      /\b(transitional|dummy) package\b/i.test(description) ||
      /\b(weapon|firearm|ammunition|explosive|missile|ballistic|rifle|military|armament)s?\b/i.test(name+' '+description)) return null;
  const domain=existingDomain || rules.find(([pattern]) => pattern.test(description))?.[1] || sections[section] || 'general';
  const hash=createHash('sha256').update(name).digest('hex').slice(0,12);
  const slug=name.replace(/[^a-z0-9]+/g,'-').replace(/-$/,'').slice(0,80);
  const url='https://packages.debian.org/'+suite+'/'+name;
  return {id:'debian-'+domain+'-'+slug+'-'+hash,name,type:'software',domain,virtual:true,pack:'debian-'+domain,
    summary:(description+' · Debian '+suite+' · '+version).slice(0,240),url,source:url,
    tags:[...new Set([domain,'debian','package',section].filter(t => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t)))],
    pricing:'unknown',reviewedAt:null,debianSource:{package:name,version,architecture:arch,section,suite,
      sourcePackage:String(fields.Source || name).split(' ')[0]}};
}
