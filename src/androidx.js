import {createHash} from 'node:crypto';
export const GOOGLE_MAVEN='https://dl.google.com/dl/android/maven2/';
export function androidxArtifact(group,artifact,versions,googleAndroid=false,firebase=false){
 if(!(firebase?/^com\.google\.firebase(?:\.[a-z][a-z0-9]*)*$/:googleAndroid?/^com\.google\.android(?:\.[a-z][a-z0-9]*)+$/:/^androidx(?:\.[a-z][a-z0-9]*)+$/).test(group) || !/^[a-z0-9][a-z0-9.-]*$/.test(artifact) ||
    !Array.isArray(versions) || !versions.length)return null;
 const valid=versions.filter(v=>/^[0-9][a-zA-Z0-9.+_-]*$/.test(v));if(!valid.length)return null;
 const stable=valid.filter(v=>/^\d+(?:\.\d+)+$/.test(v)),latest=(stable.length?stable:valid).at(-1);
 const coordinate=group+':'+artifact,hash=createHash('sha256').update(coordinate).digest('hex').slice(0,24);
 const pack=(firebase?'firebase-':googleAndroid?'google-android-':'androidx-')+hash[0],url=GOOGLE_MAVEN+group.replace(/\./g,'/')+'/'+artifact+'/maven-metadata.xml';
 const source={group,artifact,latest,versionCount:valid.length,stable:stable.length>0};
 return {id:pack+'-'+hash,pack,name:coordinate,type:'framework',domain:'mobile',virtual:true,
  summary:((firebase?'Firebase':googleAndroid?'Google Android':'AndroidX')+' Maven library · '+coordinate+' · '+latest).slice(0,240),url,
  source:GOOGLE_MAVEN+group.replace(/\./g,'/')+'/group-index.xml',
  tags:['android',firebase?'firebase':googleAndroid?'google-android':'androidx','maven'],pricing:'unknown',
  ...(firebase?{firebaseSource:source}:googleAndroid?{googleAndroidSource:source}:{androidxSource:source})};
}
