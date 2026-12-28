import{createHash}from'node:crypto';
export function goModule(x){
 const path=x?.Path,version=x?.Version,timestamp=x?.Timestamp;
 if(typeof path!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._~/-]+$/.test(path)||path.includes('..')||
 typeof version!=='string'||!/^v[0-9][A-Za-z0-9.+-]*$/.test(version)||!Number.isFinite(Date.parse(timestamp)))return null;
 const hash=createHash('sha256').update(path).digest('hex'),pack='gomod-development-'+hash.slice(0,1);
 return {id:pack+'-'+hash.slice(0,24),pack,name:path,type:'software',domain:'development',virtual:true,
 summary:('Go module · '+version).slice(0,240),url:'https://pkg.go.dev/'+path,
 source:'https://index.golang.org/index',tags:['go','golang','module'],pricing:'unknown',
 goModuleSource:{path,version,timestamp}};
}
