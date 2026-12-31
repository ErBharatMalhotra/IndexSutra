import {createHash} from 'node:crypto';

export const FONT_LICENSES={ofl:'SIL Open Font License',apache:'Apache License',ufl:'Ubuntu Font License'};
export const fontSlug=name=>String(name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');

export function googleFontFamily(meta,license,dir,revision,licenseFile) {
 if(!FONT_LICENSES[license] || !/^[a-z0-9]+$/.test(dir) || !/^[a-f0-9]{40}$/.test(revision) ||
    typeof meta?.family!=='string' || fontSlug(meta.family)!==dir || !meta.isOpenSource ||
    licenseFile!==({ofl:'OFL.txt',apache:'LICENSE.txt',ufl:'UFL.txt'})[license])return null;
 const hash=createHash('sha256').update(license+'/'+dir).digest('hex').slice(0,16);
 const pack='google-fonts-'+hash[0],family=meta.family.trim();
 const source='https://github.com/google/fonts/tree/'+revision+'/'+license+'/'+dir;
 return {id:pack+'-'+hash,pack,name:family,type:'software',domain:'design',virtual:true,
  summary:('Google Fonts · '+(meta.category || 'Typeface')+' · '+FONT_LICENSES[license]).slice(0,240),
  url:'https://fonts.google.com/specimen/'+encodeURIComponent(family).replace(/%20/g,'+'),source,
  tags:['typography','font','google-fonts',license],pricing:'free',
  googleFontsSource:{family,category:meta.category || null,subsets:Array.isArray(meta.subsets)?meta.subsets.filter(s=>typeof s==='string'):[],
   license:FONT_LICENSES[license],licenseUrl:'https://github.com/google/fonts/blob/'+revision+'/'+license+'/'+dir+'/'+licenseFile,revision}};
}
