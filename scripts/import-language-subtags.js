import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {root} from '../src/catalog.js';
import {languageSubtags} from '../src/language-subtags.js';
import {replaceSourcePacks} from '../src/pack-registry.js';
const path=join(root,'data/language-subtags-manifest.json');
let old={};try{old=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<7*86400000)process.exit(0);
const response=await fetch('https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry',
 {signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('IANA HTTP '+response.status);
const text=await response.text(),rows=languageSubtags(text);
if(rows.length<8000 || new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Incomplete language registry');
const groups=new Map(),specs=[];
for(const row of rows){if(!groups.has(row.pack))groups.set(row.pack,[]);groups.get(row.pack).push(row);}
for(const [id,items] of groups){
 items.sort((a,b)=>a.id.localeCompare(b.id));const file=id+'.json.gz';
 await writeFile(join(root,'data/indexes',file),gzipSync(JSON.stringify(items)));
 specs.push({id,file,domain:'languages',source:'ianalanguage',prefix:id+'-'});
}
await replaceSourcePacks('ianalanguage',specs);
await writeFile(path,JSON.stringify({checkedAt:new Date().toISOString(),indexed:rows.length,
 sha256:createHash('sha256').update(text).digest('hex'),scope:'BCP 47 registered subtags and tags, including deprecated entries.'},null,2)+'\n');
console.log('Indexed '+rows.length+' language registry records.');
