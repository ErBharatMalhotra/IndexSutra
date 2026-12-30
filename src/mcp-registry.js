import {createHash} from 'node:crypto';
export const MCP_REGISTRY='https://registry.modelcontextprotocol.io/v0.1/servers';
export function registryServer(item){
  const s=item?.server,m=item?._meta?.['io.modelcontextprotocol.registry/official'];
  if(!s || !m || m.status!=='active' || m.isLatest!==true ||
    !/^[a-z0-9][a-z0-9.-]*\/[a-z0-9][a-z0-9._-]*$/i.test(s.name || '') ||
    typeof s.version!=='string' || !s.version || s.version.length>150)return null;
  const hash=createHash('sha256').update(s.name).digest('hex').slice(0,24),pack='mcp-registry-'+hash[0];
  const transports=[...new Set((s.remotes || []).map(r=>r.type).filter(t=>['streamable-http','sse'].includes(t)))];
  const packageTypes=[...new Set((s.packages || []).map(p=>p.registryType).filter(t=>typeof t==='string' && /^[a-z0-9-]+$/.test(t)))];
  if(!transports.length && !packageTypes.length)return null;
  const url=MCP_REGISTRY+'/'+encodeURIComponent(s.name)+'/versions/latest';
  return {id:pack+'-'+hash,pack,name:s.title?.trim().slice(0,200) || s.name,type:'mcp',domain:'ai',virtual:true,
    summary:('MCP Registry · '+s.name+' · '+s.version).slice(0,240),url,source:MCP_REGISTRY,
    tags:['ai','mcp','mcp-registry',...transports],pricing:'unknown',
    mcpRegistrySource:{name:s.name,version:s.version,updatedAt:m.updatedAt || m.publishedAt || null,transports,packageTypes}};
}
