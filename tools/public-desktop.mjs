import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {parseEnv} from 'node:util';

export function publicDesktopConfig(environment={}){
 const githubRepoUrl=(environment.GITHUB_REPO_URL||'https://github.com/spiderkd/Test-Of-games').trim();
 if(githubRepoUrl){
  const url=new URL(githubRepoUrl);
  if(url.protocol!=='https:'||url.hostname!=='github.com'||url.username||url.password||url.port)throw Error('GITHUB_REPO_URL must be an HTTPS github.com URL.');
 }
 return {githubRepoUrl};
}
export async function buildPublicDesktop(root,out,environment=process.env){
 let settings={};
 for(const name of ['.env','.env.local']){
  try{Object.assign(settings,parseEnv(await readFile(join(root,name),'utf8')));}catch(error){if(error.code!=='ENOENT')throw error;}
 }
 const config=publicDesktopConfig({...settings,...environment});
 await mkdir(join(out,'desktop'),{recursive:true});
 await writeFile(join(out,'desktop','public-config.json'),JSON.stringify(config,null,2)+'\n');
 const names=(await readdir(join(root,'LICENSES'))).sort();
 const group=name=>/Audio|Firearm|Wire-Audio/.test(name)?'Audio':/Circuit-Link|Kart-Rush|Pool-Deathmatch|STOMPER|The-Tower/.test(name)?'Games':/OFL/.test(name)?'Fonts':/KayKit|WRAD|Mixamo|FPS-Weapon|FPS-Bathhouse|Generated|Microsoft/.test(name)?'Assets':'Libraries and index';
 const documents=[...['LICENSE.md','THIRD_PARTY_NOTICES.md','LICENCES.md'].map(name=>({name,path:name,group:'Overview'})),...names.map(name=>({name,path:'LICENSES/'+name,group:group(name)}))];
 await mkdir(join(out,'desktop'),{recursive:true});
 await writeFile(join(out,'desktop','licenses-manifest.json'),JSON.stringify({documents},null,2)+'\n');
}
