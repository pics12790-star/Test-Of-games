import {buildPublicDesktop} from './public-desktop.mjs';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
import { cp, mkdir, readFile, writeFile, readdir, access, mkdtemp, rm } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import {buildWire,compressTextTree} from './wire-build.mjs';
import {collectKitchenAssets} from './kitchen-assets.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=join(root,'game-sources'),out=join(root,'dist');
const dependencies=join(root,'node_modules');
async function exists(path){try{await access(path);return true}catch{return false}}
async function depsFor(){return dependencies}
function command(args,cwd){const result=spawnSync(process.execPath,args,{cwd,stdio:'inherit'});if(result.error)throw result.error;if(result.status!==0)throw Error('Build command failed: '+args[0])}
async function scopeAssets(folder){
  for(const item of await readdir(folder,{withFileTypes:true})){
    const path=join(folder,item.name);
    if(item.isDirectory())await scopeAssets(path);
    else if(/\.(js|css|html)$/.test(item.name)){
      const before=await readFile(path,'utf8');
      const after=before.replace(/(["'`(])\/(img|fonts|textures|models|audio|vendor)\//g,'$1./$2/')
        .replaceAll('src="/${urlDoBrasao','src="./${urlDoBrasao');
      if(after!==before)await writeFile(path,after);
    }
  }
}
await mkdir(out,{recursive:true});await cp(join(root,'site'),out,{recursive:true});
for(const name of ['LICENSE.md','THIRD_PARTY_NOTICES.md','LICENSES'])await cp(join(root,name),join(out,name),{recursive:true});
if(await exists(join(root,'LICENCES.md')))await cp(join(root,'LICENCES.md'),join(out,'LICENCES.md'));
await buildPublicDesktop(root,out);
const only=process.argv.slice(2);
for(const slug of ['puzzle','tower','kitchen','racing','fps','stomper']){
  if(only.length && !only.includes(slug))continue;
  const game=join(source,slug),destination=join(out,'games',slug);await mkdir(destination,{recursive:true});
  if(slug==='stomper'){
    const sourceBuild=join(source,'stomper','Build');
    await cp(sourceBuild,destination,{recursive:true});
    let html=await readFile(join(destination,'index.html'),'utf8');
    html=html.replace('<html','<html data-collection-game=\"stomper\"').replace('</head>','<script src=\"./collection-adapter.js\"></script>\n<script src=\"./stomper-collection-bridge.js\"></script>\n</head>');
    await writeFile(join(destination,'index.html'),html);
    await cp(join(root,'site/collection-adapter.js'),join(destination,'collection-adapter.js'));
    await cp(join(root,'site/stomper-collection-bridge.js'),join(destination,'stomper-collection-bridge.js'));
    await cp(join(root,'site/cellar-metrics.mjs'),join(destination,'cellar-metrics.mjs'));
    await scopeAssets(destination);
    for(const name of ['index.wasm','index.pck']){const data=await readFile(join(destination,name));await writeFile(join(destination,name+'.br'),brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:9}}));await writeFile(join(destination,name+'.gz'),gzipSync(data,{level:9}));}
    for(const item of await readdir(destination))if(item.endsWith('.import'))await rm(join(destination,item));
    console.log('Ready: stomper');
    continue;
  }
  if(slug==='fps'){
    await scopeAssets(join(game,'public'));
    command(['tools/build.mjs'],game);await cp(join(game,'dist'),destination,{recursive:true});
  } else if(slug==='puzzle') {
    const deps=await depsFor(slug);
    await buildWire(game,destination,{tscPath:join(deps,'typescript-wire/bin/tsc')});
  } else {
    const deps=await depsFor(slug);
    const {build}=await import(pathToFileURL(join(deps,'vite/dist/node/index.js')).href);
    const three=join(deps,slug==='racing'?'three-racing':'three-kitchen');
    let publicStage;
    if(slug==='kitchen'){
      const cache=resolve(root,'.cache');await mkdir(cache,{recursive:true});publicStage=await mkdtemp(join(cache,'kitchen-assets-'));
      for(const asset of await collectKitchenAssets(game)){const target=join(publicStage,asset.name);await mkdir(dirname(target),{recursive:true});await cp(join(game,'public',asset.name),target);}
    }
    try{await build({root:game,configFile:false,publicDir:publicStage,base:'./',cacheDir:join(root,'.cache',slug),
      resolve:{alias:[{find:/^three$/,replacement:join(three,'build/three.module.js')},{find:/^three\/(?:addons|examples\/jsm)\//,replacement:join(three,'examples/jsm')+'/'},{find:'lil-gui',replacement:join(deps,'lil-gui/dist/lil-gui.esm.js')}]},
      define:{__APP_CONFIG__:JSON.stringify({name:'The Tower',shortName:'The Tower',description:'Defend the keep.',themeColor:'#25251f'})},
      build:{outDir:destination,emptyOutDir:true,sourcemap:false,target:'es2022',chunkSizeWarningLimit:2000},
    });}finally{if(publicStage){if(!resolve(publicStage).startsWith(resolve(root,'.cache')+sep))throw Error('Unsafe public staging path');await rm(publicStage,{recursive:true,force:true});}}
  }
  if(slug==='kitchen'){
    const assets=await collectKitchenAssets(game);
    await writeFile(join(destination,'kitchen-assets.json'),JSON.stringify({assets},null,2));
  }
  await scopeAssets(destination);
  let html=await readFile(join(destination,'index.html'),'utf8');
  html=html.replace(/<html\b/,'<html data-collection-game="'+slug+'"').replace('</head>','<script src="./collection-adapter.js"></script>\n</head>');
  await writeFile(join(destination,'index.html'),html);await cp(join(root,'site/collection-adapter.js'),join(destination,'collection-adapter.js'));
  for(const file of ['LICENSE','README.md','ASSET_SOURCES.md','STARTER_SOURCE.md'])if(await exists(join(game,file)))await cp(join(game,file),join(destination,file));
  if(slug==='puzzle')await compressTextTree(destination);
  console.log('Ready: '+slug);
}
// Compress every game's text and the shared shell, including partial builds.
await compressTextTree(out);
console.log('Built six-game collection in '+out);

