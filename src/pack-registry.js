import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './catalog.js';

export async function replaceSourcePacks(source, specs) {
  const path=join(root,'data/pack-registry.json');
  const current=JSON.parse(await readFile(path,'utf8'));
  const next=[...current.filter(p => p.source !== source),...specs].sort((a,b) => a.id.localeCompare(b.id));
  if (new Set(next.map(p => p.id)).size !== next.length) throw Error('Duplicate pack ID');
  await writeFile(path,JSON.stringify(next,null,2)+'\n');
}
