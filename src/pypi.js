import {createHash} from 'node:crypto';

export function pypiProject(name) {
  if (typeof name !== 'string' || name.length > 200 || !/^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(name)) return null;
  const normalized=name.toLowerCase().replace(/[-_.]+/g,'-');
  const hash=createHash('sha256').update(normalized).digest('hex').slice(0,24);
  const pack='pypi-'+hash.slice(0,2);
  return {id:pack+'-'+hash,pack,name:normalized,type:'software',domain:'development',virtual:true,
    summary:'Python package registered on PyPI: '+normalized, url:'https://pypi.org/project/'+normalized+'/',
    source:'https://pypi.org/simple/',tags:['python','pypi','package'],pricing:'unknown',
    pypiSource:{name:normalized}};
}

export function pypiName(value) {
  try {
    const url=new URL(value);
    if (!['pypi.org','www.pypi.org','pypi.python.org'].includes(url.hostname.toLowerCase())) return null;
    const match=url.pathname.match(/^\/project\/([A-Za-z0-9._-]+)\/?$/i);
    return match ? match[1].toLowerCase().replace(/[-_.]+/g,'-') : null;
  } catch { return null; }
}
