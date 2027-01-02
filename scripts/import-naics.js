import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {naicsRecord} from '../src/naics.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/naics-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<30*86400000)process.exit(0);
const url='https://www.census.gov/naics/2022NAICS/6-digit_2022_Codes.xlsx';
const response=await fetch(url,{signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('NAICS HTTP '+response.status);
const bytes=Buffer.from(await response.arrayBuffer());
const rows=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-naics.py'],
 {cwd:root,input:bytes,encoding:'utf8',maxBuffer:10*1024*1024}));
const structure=await fetch('https://www.census.gov/naics/2022NAICS/2022_NAICS_Structure.xlsx',
 {signal:AbortSignal.timeout(90000)});
if(!structure.ok)throw Error('NAICS structure HTTP '+structure.status);
const structureBytes=Buffer.from(await structure.arrayBuffer());
const hierarchy=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['scripts/extract-naics.py','--structure'],
 {cwd:root,input:structureBytes,encoding:'utf8',maxBuffer:10*1024*1024}));
// The structure workbook marks trilateral titles with a trailing T.
for(const [code,title] of hierarchy)if(/^(?:\d{2,5}|31-33|44-45|48-49)$/.test(code))
 rows.push([code,title.replace(/T$/, '').trim()]);
const groups=new Map(),seen=new Set();
for(const [code,title] of rows){
 const item=naicsRecord(code,title);if(!item || seen.has(item.id))continue;
 seen.add(item.id);if(!groups.has(item.pack))groups.set(item.pack,[]);
 groups.get(item.pack).push(item);
}
if(seen.size<900 || groups.size<15)throw Error('Incomplete NAICS snapshot');
const specs=[];
for(const [id,items] of groups){
 items.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain:items[0].domain,source:'naics',prefix:id+'-'});
}
await replaceSourcePacks('naics',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),year:2022,indexed:seen.size,
 sha256:createHash('sha256').update(bytes).update(structureBytes).digest('hex'),source:url,
 scope:'Sector, subsector, industry group, industry and six-digit national industry.'},null,2)+'\n');
