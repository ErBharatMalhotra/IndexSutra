import { root, loadCatalog } from '../src/catalog.js';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scanPackedBuild } from '../src/packed-build.js';
const registry=JSON.parse(await readFile(join(root,'data/pack-registry.json'),'utf8'));
const entries=await loadCatalog({excludeIndexes:registry.map(p=>p.file)});
const {coverage}=await scanPackedBuild(entries,registry,{buildFilters:false});
console.log(JSON.stringify(coverage,null,2));
