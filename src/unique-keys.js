// Compact fingerprints keep the catalog scan bounded. Any fingerprint collision
// is resolved against the original strings in a second pass.
export function fingerprint(value) {
  let a=0xdeadbeef,b=0x41c6ce57;
  for(let i=0;i<value.length;i++){
    const c=value.charCodeAt(i);
    a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);
  }
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
  b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return 4294967296*(b&2097151)+(a>>>0);
}

export class UniqueKeys {
  constructor(hash=fingerprint){this.hash=hash;this.seen=new Set();this.collisions=new Set();}
  add(value){
    const key=this.hash(value);
    if(this.seen.has(key))this.collisions.add(key);
    else this.seen.add(key);
  }
  verify(values,label){
    this.seen.clear();
    if(!this.collisions.size)return;
    const exact=new Set();
    for(const value of values){
      if(!this.collisions.has(this.hash(value)))continue;
      if(exact.has(value))throw Error('Duplicate '+label+': '+value);
      exact.add(value);
    }
  }
}
