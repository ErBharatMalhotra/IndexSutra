import { readFile, writeFile, mkdir, copyFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { root, DOMAINS } from '../src/catalog.js';
import { sha256, validateRepositories, repositoryForDomain } from '../src/data-repositories.js';

// Run after hydration and import validation. Without a cross-repository token,
// retain a reviewable artifact and leave the main repository pins untouched.
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const configPath=join(root,'data/repositories.json');
const repos=await read(configPath), registry=await read(join(root,'data/pack-registry.json'));
validateRepositories(repos,Object.keys(DOMAINS));
const out=join(root,'.cache','data-proposal');
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
const changes=[];
for (const repo of repos) {
  const files=[];
  const dir=join(root,'.cache','catalog-repos',repo.repository.split('/')[1]);
  const old=await read(join(dir,'packs.json')), oldMap=new Map(old.map(p=>[p.file,p.sha256]));
  for (const pack of registry.filter(p=>repositoryForDomain(repos,p.domain)===repo)) {
    if (!/^[a-z0-9-]+\.json\.gz$/.test(pack.file)) throw Error('Invalid pack filename');
    const bytes=await readFile(join(root,'data/indexes',pack.file));
    files.push({file:pack.file,sha256:sha256(bytes)});
  }
  files.sort((a,b)=>a.file.localeCompare(b.file));
  const current=new Map(files.map(p=>[p.file,p.sha256]));
  const changed=files.filter(p=>oldMap.get(p.file)!==p.sha256);
  const removed=old.filter(p=>!current.has(p.file));
  if (!changed.length && !removed.length) continue;
  const artifact=join(out,repo.repository.split('/')[1]);
  await mkdir(join(artifact,'packs'),{recursive:true});
  for (const p of changed) await copyFile(join(root,'data/indexes',p.file),join(artifact,'packs',p.file));
  await writeFile(join(artifact,'packs.json'),JSON.stringify(files,null,2)+'\n');
  await writeFile(join(artifact,'removed.json'),JSON.stringify(removed.map(p=>p.file),null,2)+'\n');
  changes.push({repo,dir,files,changed,removed});
}
const token=process.env.INDEXSUTRA_DATA_TOKEN;
let ready=!changes.length || Boolean(token);
const proposals=[];
if (changes.length && token) {
  const env={...process.env,GH_TOKEN:token};
  const run=(cmd,args,cwd=root)=>execFileSync(cmd,args,{cwd,env,encoding:'utf8',stdio:'pipe'}).trim();
  for (const {repo,dir,files,changed,removed} of changes) {
    const git=(...args)=>run('git',['-c','credential.helper=','-c','credential.helper=!gh auth git-credential',...args],dir);
    if (git('status','--porcelain')) throw Error('Dirty data checkout: '+repo.repository);
    const branch='automation/catalog-'+(process.env.GITHUB_RUN_ID || Date.now())+'-'+(process.env.GITHUB_RUN_ATTEMPT || '1');
    git('fetch','origin','main');
    if(git('rev-parse','HEAD^{tree}')!==git('rev-parse','FETCH_HEAD^{tree}')) throw Error('Data main differs from pinned snapshot: '+repo.repository);
    git('switch','-c',branch,'FETCH_HEAD');
    for (const p of changed) await copyFile(join(root,'data/indexes',p.file),join(dir,'packs',p.file));
    for (const p of removed) {
      if (!/^[a-z0-9-]+\.json\.gz$/.test(p.file)) throw Error('Invalid removed pack');
      await rm(join(dir,'packs',p.file));
    }
    await writeFile(join(dir,'packs.json'),JSON.stringify(files,null,2)+'\n');
    git('add','--all');
    git('-c','user.name=IndexSutra Automation','-c','user.email=indexsutra-automation@users.noreply.github.com',
      'commit','-m','Propose catalog pack refresh');
    const revision=git('rev-parse','HEAD');
    git('push','origin','HEAD:refs/heads/'+branch);
    const url=run('gh',['pr','create','--repo',repo.repository,'--base','main','--head',branch,'--draft',
      '--title','Review IndexSutra catalog refresh','--body','Review source changes and checksums. Merge this data PR before the matching main repository PR. Preserve the proposed commit when merging.']);
    repo.revision=revision;
    proposals.push({repository:repo.repository,revision,url});
  }
  await writeFile(configPath,JSON.stringify(repos,null,2)+'\n');
}
await writeFile(join(out,'result.json'),JSON.stringify({ready,changedRepositories:changes.map(c=>c.repo.repository),proposals},null,2)+'\n');
if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT,'ready='+ready+'\n',{flag:'a'});
console.log(ready ? 'Catalog proposal ready.' : 'Data changes saved as an artifact. Configure INDEXSUTRA_DATA_TOKEN to open data PRs.');
