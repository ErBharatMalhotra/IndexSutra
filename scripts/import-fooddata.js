import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from '../src/catalog.js';
import { catalogRows } from '../src/gutenberg.js';
import { zipCsv } from '../src/zip-entry.js';
import { foodDataRecord } from '../src/fooddata.js';
const manifestPath=join(root,'data/fooddata-manifest.json');
let previous={};
try { previous=JSON.parse(await readFile(manifestPath,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (process.argv.includes('--refresh') && previous.checkedAt &&
    Date.now()-Date.parse(previous.checkedAt) < 7*86400000) {
  console.log('FoodData catalog is within its weekly refresh window.'); process.exit(0);
}
const page=await fetch('https://fdc.nal.usda.gov/download-datasets/',{signal:AbortSignal.timeout(60000)});
if (!page.ok) throw Error('FoodData download page HTTP ' + page.status);
const matches=[...(await page.text()).matchAll(/\/fdc-datasets\/(FoodData_Central_foundation_food_csv_\d{4}-\d{2}-\d{2}\.zip)/g)]
  .map(m => m[1]).sort();
if (!matches.length) throw Error('No Foundation Foods archive found');
const archives=[
  {dataset:'sr_legacy_food',file:'FoodData_Central_sr_legacy_food_csv_2018-04.zip'},
  {dataset:'foundation_food',file:matches.at(-1)}
];
const records=new Map(), checks=[];
function objects(csv) {
  const rows=catalogRows(csv), header=rows.next().value;
  if (!header) throw Error('Empty FoodData CSV');
  return Array.from(rows,row => Object.fromEntries(header.map((key,i) => [key,row[i] || ''])));
}
for (const {dataset,file} of archives) {
  const response=await fetch('https://fdc.nal.usda.gov/fdc-datasets/' + file,{signal:AbortSignal.timeout(180000)});
  if (!response.ok) throw Error(file + ': HTTP ' + response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  const categories=new Map(objects(zipCsv(bytes,'food_category.csv')).map(r => [r.id,r.description]));
  let count=0;
  for (const row of objects(zipCsv(bytes,'food.csv'))) {
    const record=foodDataRecord(row,categories.get(row.food_category_id),dataset);
    if (record && !records.has(record.id)) { records.set(record.id,record); count++; }
  }
  checks.push({file,dataset,count,sha256:createHash('sha256').update(bytes).digest('hex')});
}
if (records.size < 7000) throw Error('Unexpectedly small FoodData catalog');
const entries=[...records.values()].sort((a,b) => a.id.localeCompare(b.id));
await writeFile(join(root,'data/indexes/fooddata.json'),JSON.stringify(entries,null,2)+'\n');
await writeFile(manifestPath,JSON.stringify({checkedAt:new Date().toISOString(),indexed:entries.length,checks},null,2)+'\n');
console.log('Indexed ' + entries.length + ' USDA FoodData Central food records.');
