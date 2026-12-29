import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest().readUInt32BE(0);
// Rotate sources first, then packs within a source. Pack sharding should not
// give one provider more chances than another.
export function orderedAuditPacks(packs,day) {
 const sources=new Map();
 for(const p of packs){
  if(!sources.has(p.source))sources.set(p.source,[]);
  sources.get(p.source).push(p);
 }
 const names=[...sources.keys()].sort();
 if(!names.length)return [];
 const offset=((day%names.length)+names.length)%names.length;
 const ordered=[...names.slice(offset),...names.slice(0,offset)];
 return ordered.flatMap(name=>sources.get(name).sort((a,b)=>
  hash(day+':'+a.id)-hash(day+':'+b.id) || a.id.localeCompare(b.id)));
}
