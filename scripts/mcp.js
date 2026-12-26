import { createInterface } from 'node:readline';
import { iterateCatalog, searchCatalogStream, findCatalogResource, TYPES, LABELS, DOMAINS } from '../src/catalog.js';
import { readFile } from 'node:fs/promises';
import { root } from '../src/catalog.js';
import { join } from 'node:path';
const ukRedirects=JSON.parse(await readFile(join(root,'data/ukdata-redirects.json'),'utf8'));
let counts;
async function catalogCounts() {
  if (!counts) {
    const domains={}, types={};
    for await (const e of iterateCatalog()) {
      const domain=e.domain || 'ai';
      domains[domain]=(domains[domain] || 0)+1;
      types[e.type]=(types[e.type] || 0)+1;
    }
    counts={domains,types};
  }
  return counts;
}
const tools = [
  { name: 'search_resources', description: 'Search the IndexSutra catalog.', inputSchema: { type: 'object', properties: { q: { type: 'string' }, domain: { type: 'string', enum: Object.keys(DOMAINS) }, type: { type: 'string', enum: TYPES }, limit: { type: 'integer', minimum: 1, maximum: 100 } }, additionalProperties: false } },
  { name: 'get_resource', description: 'Get a resource by its stable ID.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false } },
  { name: 'list_domains', description: 'List topics and resource counts.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'list_categories', description: 'List resource categories and counts.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } }
];
async function handle(method, params = {}) {
  if (method === 'initialize') {
    const supported = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
    return { protocolVersion: supported.includes(params.protocolVersion) ? params.protocolVersion : supported[0],
      capabilities: { tools: {} }, serverInfo: { name: 'indexsutra', version: '0.1.0' } };
  }
  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools };
  if (method === 'tools/call') {
    const args = params.arguments || {};
    let result;
    if (params.name === 'search_resources') {
      if (args.domain && !Object.hasOwn(DOMAINS, args.domain)) throw Error('Unknown domain');
      if (args.type && !TYPES.includes(args.type)) throw Error('Unknown type');
      const limit = Math.min(100, Math.max(1, Number(args.limit) || 20));
      result = (await searchCatalogStream(args,limit)).resources;
    } else if (params.name === 'get_resource') {
      result = await findCatalogResource(ukRedirects[args.id] || args.id);
      if (!result) throw Error('Resource not found');
    } else if (params.name === 'list_domains') {
      const {domains}=await catalogCounts();
      result = Object.entries(DOMAINS).map(([domain, label]) => ({ domain, label, count: domains[domain] || 0 }));
    } else if (params.name === 'list_categories') {
      const {types}=await catalogCounts();
      result = TYPES.map(type => ({ type, label: LABELS[type], count: types[type] || 0 }));
    } else throw Error('Unknown tool');
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  }
  throw Object.assign(Error('Method not found'), { code: -32601 });
}
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of lines) {
  let request;
  try { request = JSON.parse(line); }
  catch { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); continue; }
  if (!request || !Object.hasOwn(request, 'id')) continue;
  let response;
  try { response = { jsonrpc: '2.0', id: request.id, result: await handle(request.method, request.params) }; }
  catch (error) { response = { jsonrpc: '2.0', id: request.id, error: { code: error.code || -32602, message: error.message } }; }
  process.stdout.write(JSON.stringify(response) + '\n');
}
