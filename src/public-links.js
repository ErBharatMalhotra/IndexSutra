import { BlockList, isIP } from 'node:net';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
const blocked = new BlockList();
for (const [address,prefix] of [
  ['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],
  ['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],
  ['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]
]) blocked.addSubnet(address,prefix,'ipv4');
export function publicIPv4(ip) { return isIP(ip) === 4 && !blocked.check(ip,'ipv4'); }
export function checkableUrl(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') ||
        /(^|\.)(localhost|local|internal|invalid|test)$/i.test(u.hostname) ||
        u.hostname.startsWith('[') || (isIP(u.hostname) && !publicIPv4(u.hostname))) return null;
    return u;
  } catch { return null; }
}
// Some public sites reject HEAD even when their pages are available. Retry only
// explicit method rejection with a bounded GET, never authentication or rate limits.
export async function checkPublicLink(value, {probe=probePublicUrl, schedule=async()=>{}}={}) {
  await schedule(value);
  const status=await probe(value,'HEAD');
  if (status!==405 && status!==501) return {status,method:'HEAD'};
  await schedule(value);
  return {status:await probe(value,'GET'),method:'GET'};
}
export function createHostScheduler(interval=1200) {
  const next=new Map();
  return async value=>{
    const url=checkableUrl(value);
    if (!url) return;
    const at=Math.max(Date.now(),next.get(url.hostname) || 0);
    next.set(url.hostname,at+interval);
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,at-Date.now())));
  };
}
export async function probePublicUrl(value, method = 'HEAD') {
  const url = checkableUrl(value);
  if (!url || !['HEAD','GET'].includes(method)) return 'unsafe-address';
  let timer;
  try {
    const addresses = await Promise.race([
      lookup(url.hostname,{family:4,all:true}),
      new Promise((_,reject) => { timer = setTimeout(() => reject(Error('dns-timeout')),5000); })
    ]);
    if (!addresses.length || addresses.some(a => !publicIPv4(a.address))) return 'unsafe-address';
    return await new Promise(resolve => {
      const req = request(url,{method,family:4,headers:{'User-Agent':'IndexSutra-link-check/1.0',
        ...(method === 'GET' ? {Range:'bytes=0-0'} : {})},lookup:(_host,_options,cb) => cb(null,addresses[0].address,4)},res => {
        const status = res.statusCode; res.destroy(); resolve(status);
      });
      req.setTimeout(6000,() => req.destroy(Error('timeout')));
      req.on('error',() => resolve('network-error')); req.end();
    });
  } catch { return 'dns-error'; }
  finally { clearTimeout(timer); }
}
