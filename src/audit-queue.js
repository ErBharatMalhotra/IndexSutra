import { createHash } from 'node:crypto';
const order = value => createHash('sha256').update(value).digest().readUInt32BE(0);

// Rotate topics and hosts so a large source cannot consume the entire audit budget.
export function balancedAuditQueue(items, limit) {
  const domains=new Map();
  for (const item of items) {
    const domain=item.entry.domain || 'ai', host=item.url.hostname;
    if (!domains.has(domain)) domains.set(domain,new Map());
    const hosts=domains.get(domain);
    if (!hosts.has(host)) hosts.set(host,[]);
    hosts.get(host).push(item);
  }
  const groups=[...domains].sort(([a],[b]) => order(a)-order(b)).map(([,hosts]) => ({
    hosts:[...hosts].sort(([a],[b]) => order(a)-order(b)).map(([,rows]) =>
      rows.sort((a,b) => (b.lastChecked || 0)-(a.lastChecked || 0) || order(b.entry.id)-order(a.entry.id))),
    cursor:0, offset:0
  }));
  const queue=[];
  while (queue.length<limit) {
    let added=0;
    for (const group of groups) {
      if (queue.length>=limit) break;
      for (let attempt=0;attempt<group.hosts.length;attempt++) {
        const host=group.hosts[group.cursor++ % group.hosts.length];
        if (host.length) { queue.push(host.pop()); added++; break; }
      }
    }
    if (!added) break;
  }
  return queue;
}
