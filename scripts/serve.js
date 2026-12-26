import { spawn } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';
import { root, TYPES, LABELS, DOMAINS, searchCatalog } from '../src/catalog.js';
import { SOURCES } from '../src/provenance.js';
const dist = resolve(root, 'dist');
try { await stat(join(dist, 'index.html')); } catch {
  console.error('Build first with npm run build.'); process.exit(1);
}
const packs=JSON.parse(await readFile(join(dist,'data/packs.json'),'utf8'));
const ukRedirects=JSON.parse(await readFile(join(dist,'data/ukdata-redirects.json'),'utf8'));
let catalogPromise;
function apiCatalog() {
  catalogPromise ||= (async () => {
    const entries=JSON.parse(await readFile(join(dist,'api/v1/resources.json'),'utf8')).resources;
    const manifest=JSON.parse(await readFile(join(dist,'api/v2/manifest.json'),'utf8'));
    for (const shard of manifest.delta.shards) {
      const bytes=await readFile(join(dist,'api/v2',shard.path));
      for (const row of JSON.parse(gunzipSync(bytes).toString('utf8'))) entries.push(row);
    }
    for (const pack of packs) {
      const bytes=await readFile(join(root,'data/indexes',pack.file));
      for (const row of JSON.parse(gunzipSync(bytes).toString('utf8'))) entries.push(row);
    }
    return entries;
  })().catch(error => { catalogPromise=null; throw error; });
  return catalogPromise;
}
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const sendJson = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': mime['.json'], 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
};
const server = createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return sendJson(res, 405, { error: 'Method not allowed' });
    const url = new URL(req.url, 'http://localhost');
    const packFile=url.pathname.match(/^\/packs\/([a-z0-9-]+\.json\.gz)$/);
    if (packFile && packs.some(p => p.file === packFile[1])) {
      const bytes=await readFile(join(root,'data/indexes',packFile[1]));
      res.writeHead(200,{'Content-Type':'application/gzip','Access-Control-Allow-Origin':'*'});
      return res.end(req.method === 'HEAD' ? undefined : bytes);
    }
    if (url.pathname === '/api/v1/explorers/fmhy.json') {
      try {
        const data = JSON.parse(await readFile(join(root, '.cache', 'fmhy-index.json'), 'utf8'));
        return sendJson(res, 200, data);
      } catch (error) {
        if (error.code === 'ENOENT') return sendJson(res, 404, { error: 'Run npm run refresh:fmhy locally' });
        throw error;
      }
    }
    const dynamicCatalog = /^\/api\/v1\/(resources(?:\/[a-z0-9-]+(?:\.json)?)?|domains|types)$/.test(url.pathname);
    const entries = dynamicCatalog ? await apiCatalog() : null;
    if (url.pathname === '/api/v1/resources') {
      const params = Object.fromEntries(url.searchParams);
      if (params.domain && !Object.hasOwn(DOMAINS, params.domain)) return sendJson(res, 400, { error: 'Unknown domain' });
      if (params.language && !/^[a-z]{2,3}$/.test(params.language)) return sendJson(res, 400, { error: 'Invalid language code' });
      if (params.source && !Object.hasOwn(SOURCES,params.source)) return sendJson(res, 400, { error: 'Unknown source' });
      if (params.type && !TYPES.includes(params.type)) return sendJson(res, 400, { error: 'Unknown type' });
      if (params.quality && !['public-repo','active-repo','reachable-link'].includes(params.quality)) return sendJson(res, 400, { error: 'Unknown quality filter' });
      const limit = Math.min(100, Math.max(1, Number.parseInt(params.limit || '30', 10) || 30));
      const offset = Math.max(0, Number.parseInt(params.offset || '0', 10) || 0);
      const results = searchCatalog(entries, params);
      return sendJson(res, 200, { total: results.length, limit, offset, resources: results.slice(offset, offset + limit) });
    }
    if (url.pathname === '/api/v1/domains') return sendJson(res, 200, Object.entries(DOMAINS).map(([domain, label]) => ({ domain, label, count: entries.filter(e => (e.domain || 'ai') === domain).length })));
    if (url.pathname === '/api/v1/types') return sendJson(res, 200, TYPES.map(type => ({ type, label: LABELS[type], count: entries.filter(e => e.type === type).length })));
    if (/^\/api\/v1\/resources\/[a-z0-9-]+$/.test(url.pathname)) {
      const id=url.pathname.split('/').at(-1);
      const entry = entries.find(e => e.id === (ukRedirects[id] || id));
      return sendJson(res, entry ? 200 : 404, entry || { error: 'Resource not found' });
    }
    const detail = url.pathname.match(/^\/api\/v1\/resources\/([a-z0-9-]+)\.json$/);
    if (detail) {
      const entry = entries.find(e => e.id === (ukRedirects[detail[1]] || detail[1]));
      return sendJson(res,entry ? 200 : 404,entry || {error:'Resource not found'});
    }
    const pathname = decodeURIComponent(url.pathname);
    const target = resolve(dist, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!target.startsWith(dist + sep)) return sendJson(res, 403, { error: 'Forbidden' });
    const content = await readFile(target);
    res.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*' });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch {
    sendJson(res, 404, { error: 'Not found' });
  }
});
if (process.env.INDEXSUTRA_FMHY_REFRESH === '1') {
  let running = false;
  const refresh = () => {
    if (running) return;
    running = true;
    const child = spawn(process.execPath, ['scripts/refresh-fmhy.js'], { cwd:root, stdio:'ignore' });
    child.on('error', () => { running = false; });
    child.on('exit', code => { running = false; if (code) console.error('FMHY refresh failed; previous cache retained.'); });
  };
  refresh();
  setInterval(refresh, 24 * 60 * 60 * 1000).unref();
}
const port = Number(process.env.PORT ?? 3000);
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('IndexSutra running at http://localhost:' + server.address().port));
