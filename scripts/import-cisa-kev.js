import {readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {root} from '../src/catalog.js';
import {KEV_FEED,parseKevFeed} from '../src/cisa-kev.js';
const path=join(root,'data/cisa-kev.json');
let old={};
try {old=JSON.parse(await readFile(path,'utf8'));} catch(e) {if(e.code!=='ENOENT')throw e;}
if(process.argv.includes('--refresh') && old.checkedAt && Date.now()-Date.parse(old.checkedAt)<86400000)process.exit(0);
const response=await fetch(KEV_FEED,{signal:AbortSignal.timeout(90000)});
if(!response.ok)throw Error('CISA KEV HTTP '+response.status);
const data=parseKevFeed(await response.json());
if(JSON.stringify(data.entries)===JSON.stringify(old.entries) && data.catalogVersion===old.catalogVersion) {
  console.log('CISA KEV catalog unchanged.');process.exit(0);
}
data.checkedAt=new Date().toISOString();
await writeFile(path+'.tmp',JSON.stringify(data,null,2)+'\n');
await rename(path+'.tmp',path);
console.log('Indexed CISA KEV evidence for '+Object.keys(data.entries).length+' CVEs');
