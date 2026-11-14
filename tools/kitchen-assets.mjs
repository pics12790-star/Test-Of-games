import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,relative,dirname,join,sep} from 'node:path';
export async function collectKitchenAssets(game){
 const root=resolve(game,'public'),keep=new Set();
 const source=await readFile(join(game,'src/assets/AssetLibrary.ts'),'utf8');
 const definitions=source.match(/const definitions:[\s\S]*?= \[([\s\S]*?)\n    \];/);
 if(!definitions)throw Error('Kitchen model definitions not found');
 const models=[...definitions[1].matchAll(/\['[^']+',\s*'([^']+)'/g)].map(m=>'assets/kaykit/restaurant/'+m[1]+'.gltf');
 if(models.length<20)throw Error('Kitchen model definition parse incomplete');
 models.push(...['Mage','Ranger','Rig_Medium_General','Rig_Medium_MovementBasic'].map(n=>'assets/kaykit/characters/'+n+'.glb'));
 async function add(name){
  const file=resolve(root,name);if(!file.startsWith(root+sep))throw Error('Asset reference escapes public folder: '+name);
  name=relative(root,file).replaceAll('\\','/');if(keep.has(name))return;keep.add(name);
  const data=await readFile(file);let doc;
  if(name.endsWith('.gltf'))doc=JSON.parse(data);
  if(name.endsWith('.glb')){if(data.toString('ascii',0,4)!=='glTF')throw Error('Invalid GLB');const size=data.readUInt32LE(12);doc=JSON.parse(data.toString('utf8',20,20+size).trim());}
  if(doc)for(const item of [...(doc.buffers||[]),...(doc.images||[])])if(item.uri&&!item.uri.startsWith('data:'))await add(relative(root,resolve(dirname(file),decodeURIComponent(item.uri))));
 }
 for(const model of models)await add(model);
 for(const name of ['icon-192.png','icon-512.png','manifest.webmanifest','fonts/cinzel-latin.woff2','fonts/lora-latin.woff2'])await add(name);
 async function notices(dir=root){for(const e of await readdir(dir,{withFileTypes:true})){if(e.isSymbolicLink())throw Error('Linked public asset not supported');const p=join(dir,e.name);if(e.isDirectory())await notices(p);else if(/\.(txt|md)$/i.test(e.name))await add(relative(root,p));}}
 await notices();
 const files=[];for(const name of [...keep].sort())files.push({name,bytes:(await stat(join(root,name))).size});
 return files;
}
