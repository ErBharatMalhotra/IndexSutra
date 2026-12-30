import{readFile}from'node:fs/promises';
import{execFileSync}from'node:child_process';
const run=(cmd,args,env=process.env)=>execFileSync(cmd,args,{encoding:'utf8',env,stdio:'pipe'}).trim();
const result=JSON.parse(await readFile('.cache/data-proposal/result.json','utf8'));
if(!result.ready || !process.env.GH_TOKEN || !process.env.COMMIT_NAME || !process.env.COMMIT_EMAIL)
 throw Error('Publication prerequisites missing');
run('git',['fetch','origin','main']);
if(run('git',['rev-parse','HEAD'])!==run('git',['rev-parse','origin/main'])) {
 // A push can still land after the pre-proposal check. Close only drafts
 // created by this run whose heads have not changed since validation.
 for(const p of result.proposals) {
  if(!/^ErBharatMalhotra\/IndexSutra-(Tech|Science|World)$/.test(p.repository) ||
     !/^[a-f0-9]{40}$/.test(p.revision) ||
     !p.url.startsWith('https://github.com/'+p.repository+'/pull/'))continue;
  const env={...process.env,GH_TOKEN:process.env.INDEXSUTRA_DATA_TOKEN};
  if(!env.GH_TOKEN)continue;
  const args=['--repo',p.repository,p.url];
  const pr=JSON.parse(run('gh',['pr','view',...args,'--json','headRefOid,isDraft,state'],env));
  if(pr.state==='OPEN' && pr.isDraft && pr.headRefOid===p.revision)
   run('gh',['pr','close',...args,'--comment','Refresh base changed. A later scheduled run will regenerate this proposal.'],env);
 }
 console.log('Main changed during refresh; skipped publication. The next schedule will retry.');
 process.exit(0);
}
for(const p of result.proposals){
 if(!/^ErBharatMalhotra\/IndexSutra-(Tech|Science|World)$/.test(p.repository) || !/^[a-f0-9]{40}$/.test(p.revision))
  throw Error('Invalid data proposal');
 const env={...process.env,GH_TOKEN:process.env.INDEXSUTRA_DATA_TOKEN};
 if(!env.GH_TOKEN)throw Error('Data token missing');
 const args=['--repo',p.repository,p.url];
 const pr=JSON.parse(run('gh',['pr','view',...args,'--json','headRefOid,isDraft'],env));
 if(pr.headRefOid!==p.revision)throw Error('Data proposal changed');
 if(pr.isDraft)run('gh',['pr','ready',...args],env);
 run('gh',['pr','merge',...args,'--merge','--match-head-commit',p.revision],env);
 const merged=JSON.parse(run('gh',['pr','view',...args,'--json','state'],env));
 if(merged.state!=='MERGED')throw Error('Data PR not merged');
}
run('git',['add','data','third-party']);
try{run('git',['diff','--cached','--quiet']);console.log('No catalog changes.');process.exit(0);}
catch(e){if(e.status!==1)throw e;}
run('git',['-c','user.name='+process.env.COMMIT_NAME,'-c','user.email='+process.env.COMMIT_EMAIL,
 'commit','-m','Publish validated catalog refresh']);
run('git',['push','origin','HEAD:refs/heads/main']);
run('gh',['workflow','run','pages.yml','--ref','main']);
console.log('Validated catalog pushed and Pages deployment dispatched.');
