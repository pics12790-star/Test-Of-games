import {readFile,writeFile,readdir,mkdir,cp,rm} from 'node:fs/promises';
import {resolve,join,dirname,relative,sep,extname} from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
const require=createRequire(import.meta.url);
const shippedExtensions=new Set(['.webp','.woff2','.mp3','.txt','.md']);
async function files(root,dir=root){let list=[];for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())list.push(...await files(root,path));else if(entry.isFile())list.push({path,name:relative(root,path)});}return list.sort((a,b)=>a.name.localeCompare(b.name));}
export async function compressTextTree(root){
 for(const file of await files(root))if(/\.(html|css|js|mjs|json|gltf|svg|webmanifest|txt|md)$/.test(file.name)){
  const data=await readFile(file.path);if(data.length<128)continue;
  await writeFile(file.path+'.br',brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:9}}));
  await writeFile(file.path+'.gz',gzipSync(data,{level:9}));
 }
}
export async function buildWire(game,destination,{tscPath}={}){
 game=resolve(game);destination=resolve(destination);
 const tsc=tscPath||join(game,'node_modules/typescript/bin/tsc');
 const result=spawnSync(process.execPath,[tsc,'-p',game,'--inlineSourceMap','false','--inlineSources','false','--sourceMap','false'],{cwd:game,stdio:'inherit'});
 if(result.error)throw result.error;if(result.status!==0)throw Error('Wire TypeScript compilation failed');
 const compiled=await readFile(join(game,'dist/app.js'),'utf8'),css=await readFile(join(game,'src/studio.css'),'utf8');
 const assets=(await files(join(game,'src/assets'))).filter(file=>shippedExtensions.has(extname(file.name)));
 const hash=createHash('sha256').update(compiled).update(css);
 for(const file of assets)hash.update(file.name).update(await readFile(file.path));
 const buildId=hash.digest('hex').slice(0,16);
 const esbuildPath=require.resolve('esbuild');
 const {transform}=require(esbuildPath);
 const js=await transform(compiled.replaceAll('__WIRE_BUILD_ID__',buildId),{loader:'js',minify:true,format:'iife',target:'es2017',legalComments:'eof',sourcemap:false});
 const versionedCss=css.replace(/url\((['"]?)(assets\/[^'"\)]+)\1\)/g,(_all,quote,path)=>`url(${quote}${path}?v=${buildId}${quote})`);
 const minCss=await transform(versionedCss,{loader:'css',minify:true});
 // Clear only this build's validated asset output; retain every source image.
 const assetTarget=resolve(destination,'assets');
 if(assetTarget===destination||!assetTarget.startsWith(destination+sep))throw Error('Unsafe output asset directory');
 await mkdir(destination,{recursive:true});await rm(assetTarget,{recursive:true,force:true});
 for(const file of assets){const target=join(assetTarget,file.name);await mkdir(dirname(target),{recursive:true});await cp(file.path,target);}
 await writeFile(join(destination,'app.js'),js.code);await writeFile(join(destination,'studio.css'),minCss.code);
 let html=await readFile(join(game,'src/index.html'),'utf8');
 html=html.replace('href="studio.css"',`href="studio.css?v=${buildId}"`).replace('src="app.js"',`src="app.js?v=${buildId}"`);
 await writeFile(join(destination,'index.html'),html);await cp(join(game,'LICENSE'),join(destination,'LICENSE'));
 await writeFile(join(destination,'wire-build.json'),JSON.stringify({buildId,scriptBytes:Buffer.byteLength(js.code),cssBytes:Buffer.byteLength(minCss.code),assets:assets.map(f=>f.name.replaceAll('\\','/'))},null,2));
 await compressTextTree(destination);
 return {buildId,scriptBytes:Buffer.byteLength(js.code)};
}
