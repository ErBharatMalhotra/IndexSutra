import { root, loadCatalog } from '../src/catalog.js';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scanPackedBuild } from '../src/packed-build.js';
try {
  const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
  const entries=await loadCatalog({excludeIndexes:registry.map(p=>p.file)});
  if (entries.some(e=>e.pack)) throw Error('Unregistered catalog pack');
  const {total}=await scanPackedBuild(entries,registry,{buildFilters:false});
  console.log('Validated '+total+' resources.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
