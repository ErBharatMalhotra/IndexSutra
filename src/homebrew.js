import { createHash } from 'node:crypto';

const categories=[
  [/\b(game|gaming|arcade|puzzle|chess|emulator|game engine)\b/i,'gaming'],
  [/\b(design|illustration|drawing|graphics|vector|font|typography|3d modeling)\b/i,'design'],
  [/\b(audio|video|music|movie|media|podcast|photo|image)\b/i,'media'],
  [/\b(security|privacy|cryptograph\w*|password|firewall|authentication)\b/i,'security'],
  [/\b(machine learning|artificial intelligence|llm|neural network)\b/i,'ai'],
  [/\b(database|sql|data science|data analytics)\b/i,'data'],
  [/\b(ios|android|mobile|bluetooth|usb)\b/i,'mobile'],
  [/\b(cloud|container|kubernetes|network|server|proxy)\b/i,'infrastructure'],
  [/\b(education|learning|tutorial|teaching)\b/i,'education'],
  [/\b(scientific|physics|astronomy|mathematics|math)\b/i,'science'],
  [/\b(finance|accounting|budget)\b/i,'finance'],
  [/\b(health|medical|medicine)\b/i,'health'],
  [/\b(mapping|geography|geospatial|gis)\b/i,'geography'],
  [/\b(engineering|electronics|cad)\b/i,'engineering']
];
export function homebrewRecord(item,kind) {
  if (!['formula','cask'].includes(kind) || item?.disabled || item?.deprecated) return null;
  const token=String(kind==='formula' ? item.name || '' : item.token || '');
  if (!/^[a-z0-9][a-z0-9+@._-]*$/.test(token)) return null;
  const desc=String(item.desc || '');
  if (/\b(weapon|firearm|ammunition|explosive|missile|ballistic|rifle|military|armament)s?\b/i.test(token+' '+desc)) return null;
  const domain=categories.find(([rule])=>rule.test(desc))?.[1] || (kind==='formula' ? 'development' : 'productivity');
  const hash=createHash('sha256').update(kind+'|'+token).digest('hex').slice(0,16);
  const name=String(kind==='cask' ? item.name?.[0] || token : token).trim().slice(0,500);
  const version=String(kind==='formula' ? item.versions?.stable || '' : item.version || '').slice(0,100);
  const url='https://formulae.brew.sh/'+kind+'/'+encodeURIComponent(token);
  return {id:'brew-'+domain+'-'+hash,name,type:'software',domain,virtual:true,pack:'brew-'+domain,
    summary:('Homebrew '+kind+' · '+(version || 'version not recorded')+' · '+domain).slice(0,240),
    url,source:url,tags:[domain,'homebrew',kind],aliases:[token],pricing:'unknown',reviewedAt:null,
    homebrewSource:{kind,token,version,license:kind==='formula' && typeof item.license==='string' ? item.license : null}};
}
