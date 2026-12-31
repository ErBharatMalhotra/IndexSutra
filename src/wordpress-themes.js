import {createHash} from 'node:crypto';
export function wordpressTheme(item){
 const slug=String(item?.slug || '').toLowerCase();
 if(!/^[a-z0-9][a-z0-9-]{0,199}$/.test(slug) || typeof item.name!=='string' || !item.name.trim())return null;
 const hash=createHash('sha256').update(slug).digest('hex').slice(0,24),pack='wordpress-themes-'+hash[0];
 return {id:pack+'-'+hash,pack,name:item.name.replace(/<[^>]*>/g,'').trim().slice(0,200),
  type:'software',domain:'design',virtual:true,summary:('WordPress theme · '+slug).slice(0,240),
  url:'https://wordpress.org/themes/'+slug+'/',
  source:'https://api.wordpress.org/themes/info/1.2/?action=theme_information&request%5Bslug%5D='+slug,
  tags:['wordpress','theme','website-design'],pricing:'unknown',
  wordpressThemeSource:{slug,version:String(item.version || '').slice(0,80),
   commercial:item.is_commercial===true,requiresPhp:String(item.requires_php || '').slice(0,40)}};
}
