function decodeXml(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,entity) => {
    const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
    if (entity[0] !== '#') return named[entity.toLowerCase()] || _;
    const number=entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2),16) : Number(entity.slice(1));
    return number>0 && number<=0x10ffff ? String.fromCodePoint(number) : _;
  });
}
function rawField(block,tag) {
  const match=block.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'));
  return match ? match[1] : '';
}
function field(block,tag) {
  return decodeXml(rawField(block,tag).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
}
function classify(title) {
  if (/\b(security|authentication|cryptograph\w*|tls|ipsec|oauth|privacy|certificate|encryption|s(?:mime|sh))\b/i.test(title)) return 'security';
  if (/\b(database|sql|json|xml|data format|serialization|cbor)\b/i.test(title)) return 'data';
  if (/\b(programming|language syntax|compiler|source code|api|websocket|http|html|javascript)\b/i.test(title)) return 'development';
  if (/\b(mobile|wireless|cellular|5g|4g|lte)\b/i.test(title)) return 'mobile';
  if (/\b(engineering|measurement|metrics|architecture)\b/i.test(title)) return 'engineering';
  return 'infrastructure';
}
export function rfcRecord(block) {
  const id=field(block,'doc-id'), title=field(block,'title');
  if (!/^RFC\d+$/.test(id) || !title) return null;
  const number=Number(id.slice(3)), domain=classify(title), status=field(block,'current-status');
  const year=field(rawField(block,'date'),'year');
  const obsolete=[...rawField(block,'obsoleted-by').matchAll(/<doc-id>(RFC\d+)<\/doc-id>/g)].map(m => m[1]);
  return {id:'ietf-rfc-' + domain + '-' + number,name:id + ' · ' + title,type:'reference',domain,virtual:true,pack:'rfc-' + domain,
    summary:('RFC Editor technical document · ' + (status || 'Status not listed') + (year ? ' · ' + year : '')).slice(0,240),
    url:'https://www.rfc-editor.org/info/rfc' + number + '/',
    source:'https://www.rfc-editor.org/rfc-index.xml',
    tags:['ietf','rfc',domain,...(status ? ['status-' + status.toLowerCase().replace(/[^a-z0-9]+/g,'-')] : [])],
    aliases:[id],pricing:'unknown',reviewedAt:null,
    rfcSource:{number,status,year,stream:field(block,'stream'),obsoletedBy:obsolete}};
}
export function parseRfcIndex(xml) {
  return [...xml.matchAll(/<rfc-entry>([\s\S]*?)<\/rfc-entry>/g)].map(m => rfcRecord(m[1])).filter(Boolean);
}
