// Decode consecutive JSON objects emitted by tar without extracting its files.
export async function* jsonObjectStream(stream, {array=false}={}) {
  let depth=0, quoted=false, escaped=false, parts=[];
  let state=array?'start':'objects';
  for await (const chunk of stream) {
    let start=depth ? 0 : -1;
    for (let i=0;i<chunk.length;i++) {
      const c=chunk[i];
      if (!depth) {
        if (c===32 || c===10 || c===13 || c===9) continue;
        if (array) {
          if (state==='start' && c===91) {state='first';continue;}
          if ((state==='first' || state==='separator') && c===93) {state='end';continue;}
          if (state==='separator' && c===44) {state='value';continue;}
          if (state!=='first' && state!=='value') throw Error('Invalid JSON array delimiter');
        }
        if (c!==123) throw Error('Expected JSON object');
        start=i; depth=1; continue;
      }
      if (quoted) {
        if (escaped) escaped=false;
        else if (c===92) escaped=true;
        else if (c===34) quoted=false;
      } else if (c===34) quoted=true;
      else if (c===123) depth++;
      else if (c===125 && --depth===0) {
        parts.push(chunk.subarray(start,i+1));
        yield JSON.parse(Buffer.concat(parts).toString('utf8'));
        if (array) state='separator';
        parts=[]; start=-1;
      }
    }
    if (depth && start>=0) parts.push(chunk.subarray(start));
  }
  if (depth || quoted) throw Error('Incomplete JSON object stream');
  if (array && state!=='end') throw Error('Incomplete JSON array');
}
