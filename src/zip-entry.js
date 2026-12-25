import { inflateRawSync } from 'node:zlib';
const table = Uint32Array.from({length:256},(_,n) => {
  for (let i=0; i<8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = table[(crc ^ b) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
// Read a single named member without extracting paths to the filesystem.
export function zipCsv(bytes, filename) {
  let end = -1;
  for (let i=bytes.length-22; i>=Math.max(0,bytes.length-65557); i--)
    if (bytes.readUInt32LE(i) === 0x06054b50 && i+22+bytes.readUInt16LE(i+20) === bytes.length) { end=i; break; }
  if (end < 0) throw Error('Invalid ZIP directory');
  let pos = bytes.readUInt32LE(end+16);
  for (let n=0; n<bytes.readUInt16LE(end+10); n++) {
    if (pos+46 > end || bytes.readUInt32LE(pos) !== 0x02014b50) throw Error('Invalid ZIP entry');
    const method=bytes.readUInt16LE(pos+10), crc=bytes.readUInt32LE(pos+16);
    const size=bytes.readUInt32LE(pos+20), unpacked=bytes.readUInt32LE(pos+24);
    const nameLen=bytes.readUInt16LE(pos+28), extra=bytes.readUInt16LE(pos+30), comment=bytes.readUInt16LE(pos+32);
    const local=bytes.readUInt32LE(pos+42), name=bytes.subarray(pos+46,pos+46+nameLen).toString('utf8');
    if (name.split('/').at(-1) === filename) {
      if (unpacked > 20*1024*1024 || local+30 > bytes.length || bytes.readUInt32LE(local) !== 0x04034b50)
        throw Error('Invalid ZIP member');
      const start=local+30+bytes.readUInt16LE(local+26)+bytes.readUInt16LE(local+28);
      if (start+size > bytes.length) throw Error('Truncated ZIP member');
      const compressed=bytes.subarray(start,start+size);
      const output=method === 0 ? compressed : method === 8 ? inflateRawSync(compressed,{maxOutputLength:20*1024*1024}) : null;
      if (!output || output.length !== unpacked || crc32(output) !== crc) throw Error('Invalid ZIP checksum or method');
      return output.toString('utf8').replace(/^\uFEFF/,'');
    }
    pos += 46+nameLen+extra+comment;
  }
  throw Error('Missing ZIP member: ' + filename);
}
