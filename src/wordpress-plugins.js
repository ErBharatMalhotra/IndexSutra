import {createHash} from 'node:crypto';
export const WORDPRESS_API='https://api.wordpress.org/plugins/info/1.2/';
const mappings=[
 ['security',['security','firewall','malware','captcha','authentication','privacy']],
 ['design',['themes','blocks','page-builder','website-builder','design','css','templates','typography']],
 ['business',['e-commerce','ecommerce','woocommerce','payments','payment-gateway','crm','marketing']],
 ['education',['lms','education','learning-management-system','courses','quiz']],
 ['media',['gallery','video','audio','podcast','media','music']],
 ['languages',['translation','multilingual','language','localization']],
 ['data',['database','analytics','statistics','data-visualization']],
 ['health',['health','medical','fitness','medical-records']],
 ['productivity',['forms','calendar','booking','workflow','automation','task-management']]
];
function clean(s){return typeof s==='string'?s.replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&').replace(/&#8217;|&rsquo;/gi,"'").replace(/\s+/g,' ').trim():'';}
export function wordpressPlugin(item,previousDomain){
 const slug=String(item?.slug || '').toLowerCase(),name=clean(item?.name);
 if(!/^[a-z0-9][a-z0-9-]{0,199}$/.test(slug) || !name || typeof item.version!=='string' || !item.version)return null;
 const tags=Object.keys(item.tags && typeof item.tags==='object'?item.tags:{}).filter(t=>/^[a-z0-9-]{1,80}$/.test(t)).slice(0,30);
 const inferred=mappings.find(([,keys])=>keys.some(k=>tags.includes(k)))?.[0] || 'development';
 const domain=['development',...mappings.map(([d])=>d)].includes(previousDomain)?previousDomain:inferred;
 const hash=createHash('sha256').update(slug).digest('hex').slice(0,24),pack='wordpress-plugins-'+domain+'-'+hash[0];
 const updated=clean(item.last_updated).slice(0,80);
 return {id:pack+'-'+hash,pack,name:name.slice(0,200),type:'plugin',domain,virtual:true,
  summary:('WordPress plugin · '+slug+(updated?' · Updated '+updated:'')).slice(0,240),
  url:'https://wordpress.org/plugins/'+slug+'/',
  source:WORDPRESS_API+'?action=plugin_information&request%5Bslug%5D='+slug,
  tags:['wordpress','plugin',domain],pricing:'unknown',
  wordpressSource:{slug,version:item.version.slice(0,100),tags,updated,
   activeInstalls:Number.isSafeInteger(item.active_installs)?item.active_installs:null,
   requiresPhp:clean(item.requires_php).slice(0,40),tested:clean(item.tested).slice(0,40)}};
}
