import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { worldBankProject } from '../src/worldbank-projects.js';
const manifestPath=join(root,'data/worldbank-projects-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('World Bank projects are within their weekly refresh window.'); process.exit(0);
}
const records=new Map(), size=500;
let total=Infinity;
for (let offset=0; offset<total; offset+=size) {
  const url='https://search.worldbank.org/api/v3/projects?format=json&rows=' + size + '&os=' + offset +
    '&fl=id,project_name,countryshortname,boardapprovaldate,closingdate,major_sector_name';
  let response;
  for (let attempt=0; attempt<4; attempt++) {
    response=await fetch(url,{signal:AbortSignal.timeout(90000)});
    if (response.status !== 429 && response.status < 500) break;
    await new Promise(resolve => setTimeout(resolve,3000*2**attempt));
  }
  if (!response.ok) throw Error('World Bank projects HTTP ' + response.status);
  const data=await response.json();
  if (!data.projects || typeof data.projects !== 'object' || !Number.isSafeInteger(Number(data.total)))
    throw Error('Invalid World Bank projects page');
  if (offset === 0) total=Number(data.total);
  const rows=Object.values(data.projects);
  if (!rows.length && offset < total) throw Error('Incomplete World Bank projects page ' + offset);
  for (const row of rows) {
    const record=worldBankProject(row);
    if (record) records.set(record.id,record);
  }
  await new Promise(resolve => setTimeout(resolve,1100));
}
if (records.size < total*0.98 || records.size < 10000) throw Error('Incomplete World Bank project catalog');
const entries=[...records.values()].sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/worldbank-projects.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),total,indexed:entries.length,
  api:'https://search.worldbank.org/api/v3/projects',license:'CC BY 4.0'},null,2)+'\n');
console.log('Indexed ' + entries.length + ' World Bank projects.');
