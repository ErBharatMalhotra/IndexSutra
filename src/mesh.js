function decodeXml(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_,entity) => {
    const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
    if (entity[0]!=='#') return named[entity.toLowerCase()];
    const n=entity[1].toLowerCase()==='x' ? parseInt(entity.slice(2),16) : Number(entity.slice(1));
    return n>0 && n<=0x10ffff ? String.fromCodePoint(n) : '';
  }).trim();
}
export async function* meshRecords(stream, kind) {
  const tag=kind==='descriptor' ? 'DescriptorRecord' : 'SupplementalRecord';
  const open=new RegExp('<'+tag+'(?:\\s[^>]*|)>'), close='</'+tag+'>';
  const decoder=new TextDecoder(); let buffer='', active=false, found=false;
  for await (const chunk of stream) {
    buffer+=decoder.decode(typeof chunk==='string' ? Buffer.from(chunk) : chunk,{stream:true});
    while (true) {
      if (!active) {
        const match=open.exec(buffer);
        if (!match) { buffer=buffer.slice(-128); break; }
        buffer=buffer.slice(match.index+match[0].length); active=true; found=true;
      }
      const end=buffer.indexOf(close);
      if (end<0) {
        if (buffer.length>5_000_000) throw Error('Oversized MeSH record');
        break;
      }
      yield buffer.slice(0,end);
      buffer=buffer.slice(end+close.length); active=false;
    }
  }
  buffer+=decoder.decode();
  if (!found || active || !buffer.includes('</'+tag+'Set>')) throw Error('Incomplete MeSH XML');
}
export function meshRecord(xml, kind, version) {
  const descriptor=kind==='descriptor';
  const ui=new RegExp('<'+(descriptor?'DescriptorUI':'SupplementalRecordUI')+'>([^<]+)</').exec(xml)?.[1];
  const name=new RegExp('<'+(descriptor?'DescriptorName':'SupplementalRecordName')+'>\\s*<String>([^<]+)</String>').exec(xml)?.[1];
  if (!new RegExp('^'+(descriptor?'D':'C')+'\\d{6,9}$').test(ui || '') || !name ||
      !/^\d{4}$/.test(String(version))) return null;
  const label=decodeXml(name);
  if (!label || /\b(weapon|firearm|ammunition|missile|ballistic|rifle|armament)s?\b/i.test(label)) return null;
  const trees=descriptor ? [...xml.matchAll(/<TreeNumber>([^<]+)<\/TreeNumber>/g)].map(m=>m[1]).slice(0,24) : [];
  const mapped=descriptor ? [] : [...new Set([...xml.matchAll(/<DescriptorUI>\*?([D]\d{6,9})<\/DescriptorUI>/g)].map(m=>m[1]))].slice(0,16);
  const pack=descriptor ? 'mesh-descriptors' : 'mesh-supp-'+(Number(ui.slice(1))%12);
  return {id:'mesh-'+ui.toLowerCase(),name:label.slice(0,500),type:'reference',domain:'health',
    virtual:true,pack,summary:'NLM MeSH '+(descriptor?'descriptor':'supplementary concept')+' · '+ui+' · '+version,
    url:'https://meshb.nlm.nih.gov/record/ui?ui='+ui,
    source:'https://www.nlm.nih.gov/mesh/',tags:['health','mesh','biomedical',kind],
    pricing:'unknown',reviewedAt:null,meshSource:{ui,kind,version:String(version),trees,mappedDescriptors:mapped}};
}
