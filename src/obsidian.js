import {createHash} from 'node:crypto';
export function obsidianPlugin(item,revision){
 const id=String(item?.id || ''),repo=String(item?.repo || '');
 if(!/^[a-z0-9][a-z0-9-]{0,150}$/.test(id) || !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo) ||
    typeof item.name!=='string' || !item.name.trim() || !/^[a-f0-9]{40}$/.test(revision))return null;
 const hash=createHash('sha256').update(id).digest('hex').slice(0,24),pack='obsidian-plugins-'+hash[0];
 return {id:pack+'-'+hash,pack,name:item.name.trim().slice(0,200),type:'plugin',domain:'productivity',virtual:true,
  summary:('Obsidian community plugin · '+id+' · '+repo).slice(0,240),
  url:'https://community.obsidian.md/plugins/'+id,
  source:'https://github.com/obsidianmd/obsidian-releases/blob/'+revision+'/community-plugins.json',
  tags:['obsidian','plugin','notes'],pricing:'unknown',
  obsidianSource:{id,repo,revision}};
}
