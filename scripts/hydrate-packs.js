import { pathToFileURL } from 'node:url';
import { readFile, writeFile, mkdir, copyFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { root, DOMAINS } from '../src/catalog.js';
import { sha256, validateRepositories, repositoryForDomain } from '../src/data-repositories.js';

const read=async p=>JSON.parse(await readFile(p,'utf8'));
const exists=async p=>{try {await access(p);return true;} catch {return false;}};
export async function hydratePacks({force=false}={}) {
  const repos=await read(join(root,'data/repositories.json'));
  const registry=await read(join(root,'data/pack-registry.json'));
  validateRepositories(repos,Object.keys(DOMAINS));
  const stamp=join(root,'.cache','catalog-revisions.json'), signature=JSON.stringify(repos);
  let previous='';
  try {previous=await readFile(stamp,'utf8');} catch {}
  if (!force && previous===signature &&
      (await Promise.all(registry.map(p=>exists(join(root,'data/indexes',p.file))))).every(Boolean)) return;
  for (const repo of repos) {
    const dir=join(root,'.cache','catalog-repos',repo.repository.split('/')[1]);
    await mkdir(dir,{recursive:true});
    const git=(...args)=>execFileSync('git',['-C',dir,...args],{stdio:'pipe',encoding:'utf8'}).trim();
    if (!(await exists(join(dir,'.git')))) { git('init'); git('remote','add','origin','https://github.com/'+repo.repository+'.git'); }
    let head='';
    try {head=git('rev-parse','HEAD');} catch {}
    if (head!==repo.revision) {
      git('fetch','--depth=1','origin',repo.revision);
      git('-c','core.autocrlf=false','checkout','--detach','FETCH_HEAD');
    }
    if (git('rev-parse','HEAD')!==repo.revision) throw Error('Wrong revision for '+repo.repository);
    const manifest=await read(join(dir,'packs.json'));
    const hashes=new Map(manifest.map(p=>[p.file,p.sha256]));
    for (const spec of registry.filter(p=>repositoryForDomain(repos,p.domain)===repo)) {
      if (!/^[a-z0-9-]+\.json\.gz$/.test(spec.file)) throw Error('Invalid pack filename');
      const file=join(dir,'packs',spec.file), bytes=await readFile(file);
      if (!hashes.has(spec.file) || sha256(bytes)!==hashes.get(spec.file))
        throw Error('Pack checksum mismatch: '+spec.file);
      await copyFile(file,join(root,'data/indexes',spec.file));
    }
  }
  await mkdir(join(root,'.cache'),{recursive:true});
  await writeFile(stamp,signature);
  console.log('Hydrated '+registry.length+' verified catalog packs.');
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  await hydratePacks({force:process.argv.includes('--force')});
}
