import test from 'node:test';
import assert from 'node:assert/strict';
import {registryServer} from '../src/mcp-registry.js';
import {sourceKind} from '../src/provenance.js';
test('MCP registry indexes active latest versions with a connection method',()=>{
  const item={server:{name:'io.example/server',version:'1.2.0',remotes:[{type:'streamable-http'}]},
    _meta:{'io.modelcontextprotocol.registry/official':{status:'active',isLatest:true}}};
  const row=registryServer(item);
  assert.equal(sourceKind(row),'mcpregistry');
  assert.equal(row.type,'mcp');
  assert.match(row.url,/io.example%2Fserver\/versions\/latest$/);
  assert.deepEqual(row.mcpRegistrySource.transports,['streamable-http']);
  item.server.remotes=[];
  assert.equal(registryServer(item),null);
  item.server.packages=[{registryType:'npm'}];
  assert.ok(registryServer(item));
  item._meta['io.modelcontextprotocol.registry/official'].status='deprecated';
  assert.equal(registryServer(item),null);
});
