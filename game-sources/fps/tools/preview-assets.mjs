// Experimental asset variants, written only inside this separate playtest project.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three.module.js';
const sharp = (await import(process.env.FPS_SHARP_MODULE || 'sharp')).default;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ids = ['ak','m4','scar','mp5','shotgun','awp','pistol','knife'];
const idleClips = { m4:'Fire', mp5:'Shoot' };
const idleTimes = { ak:0, m4:8.32, scar:0, mp5:3.56, shotgun:0, awp:0, pistol:0, knife:0 };
const align = n => Math.ceil(n/4)*4;
const hash = value => createHash('sha256').update(value).digest('hex');
const report = { previewOnly:true, assets:[], duplicateTextures:[] };
const duplicateCandidates = new Map();
const imageCache = new Map();
function parse(data) {
  assert.equal(data.readUInt32LE(0),0x46546c67); assert.equal(data.readUInt32LE(4),2);
  assert.equal(data.readUInt32LE(8),data.length);
  const size=data.readUInt32LE(12);
  return { json:JSON.parse(data.subarray(20,20+size).toString()), bin:data.subarray(28+size) };
}
function textureSource(texture) { return texture.source ?? texture.extensions?.EXT_texture_webp?.source; }
function visitTextureRefs(value, callback) {
  if (!value || typeof value !== 'object') return;
  for (const [key,child] of Object.entries(value)) {
    if (key.endsWith('Texture') && Number.isInteger(child?.index)) callback(child);
    else visitTextureRefs(child,callback);
  }
}
function remapList(json, key, used) {
  const mapping = new Map([...used].sort((a,b)=>a-b).map((old,index)=>[old,index]));
  json[key] = [...mapping.keys()].map(index=>json[key][index]);
  return value => { assert(mapping.has(value),`Unmapped ${key} ${value}`); return mapping.get(value); };
}
function readAnimationAccessor(json,bin,index) {
  const accessor=json.accessors[index],view=json.bufferViews[accessor.bufferView];
  assert.equal(accessor.componentType,5126);assert(!accessor.sparse);
  const width={SCALAR:1,VEC3:3,VEC4:4}[accessor.type];assert(width);
  const output=new Float32Array(accessor.count*width);
  const start=(view.byteOffset||0)+(accessor.byteOffset||0),stride=view.byteStride||width*4;
  for(let i=0;i<accessor.count;i++)for(let c=0;c<width;c++)output[i*width+c]=bin.readFloatLE(start+i*stride+c*4);
  return output;
}
function accessorBytes(json,bin,index) {
  const accessor=json.accessors[index],view=json.bufferViews[accessor.bufferView];
  assert(view && !accessor.sparse,'World accessor must have a dense buffer');
  const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[accessor.type];
  const size={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[accessor.componentType];
  assert(components && size,'Unexpected world accessor layout');
  const width=components*size,stride=view.byteStride||width,start=(view.byteOffset||0)+(accessor.byteOffset||0);
  const bytes=Buffer.alloc(accessor.count*width);
  for(let i=0;i<accessor.count;i++)bin.copy(bytes,i*width,start+i*stride,start+i*stride+width);
  return bytes;
}
function bakeIdlePose(json,bin,id) {
  const clip=json.animations?.find(a=>a.name===idleClips[id])||json.animations?.[0];
  for(const channel of clip?.channels || []) {
    const sampler=clip.samplers[channel.sampler];
    assert.equal(sampler.interpolation||'LINEAR','LINEAR');
    const times=readAnimationAccessor(json,bin,sampler.input),values=readAnimationAccessor(json,bin,sampler.output);
    const path=channel.target.path;assert(['rotation','translation','scale'].includes(path));
    const Track=path==='rotation'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;
    const value=Array.from(new Track('pose',times,values).createInterpolant().evaluate(idleTimes[id]));
    const node=json.nodes[channel.target.node];
    if(node.matrix) {
      const position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
      new THREE.Matrix4().fromArray(node.matrix).decompose(position,rotation,scale);
      node.translation=position.toArray();node.rotation=rotation.toArray();node.scale=scale.toArray();delete node.matrix;
    }
    node[path]=value;
  }
  json.animations=[];
}
function pruneWorld(json,id) {
  for (const node of json.nodes || []) {
    if (node.mesh === undefined) continue;
    const mesh = json.meshes[node.mesh];
    const arm = /arm|hand|glove/i.test(node.name || mesh.name || '') || mesh.primitives.some(p=>/arm|hand|glove/i.test(json.materials?.[p.material]?.name || ''));
    if (arm) { delete node.mesh; delete node.skin; }
  }
  const usedMeshes = new Set(json.nodes.filter(n=>n.mesh!==undefined).map(n=>n.mesh));
  const meshIndex=remapList(json,'meshes',usedMeshes);
  for(const node of json.nodes)if(node.mesh!==undefined)node.mesh=meshIndex(node.mesh);
  assert(json.meshes.length,`No world gun meshes: ${id}`);
  const usedMaterials=new Set(json.meshes.flatMap(m=>m.primitives.map(p=>p.material).filter(i=>i!==undefined)));
  const materialIndex=remapList(json,'materials',usedMaterials);
  for(const mesh of json.meshes)for(const primitive of mesh.primitives)if(primitive.material!==undefined)primitive.material=materialIndex(primitive.material);
  const usedTextures=new Set();
  for(const material of json.materials)visitTextureRefs(material,t=>usedTextures.add(t.index));
  const textureIndex=remapList(json,'textures',usedTextures);
  for(const material of json.materials)visitTextureRefs(material,t=>{t.index=textureIndex(t.index)});
  const usedImages=new Set(json.textures.map(textureSource));
  const imageIndex=remapList(json,'images',usedImages);
  for(const texture of json.textures) {
    if(texture.source!==undefined)texture.source=imageIndex(texture.source);
    if(texture.extensions?.EXT_texture_webp)texture.extensions.EXT_texture_webp.source=imageIndex(texture.extensions.EXT_texture_webp.source);
  }
  // Keep only the clip needed to sample the original world-gun idle pose.
  const clip=json.animations?.find(a=>a.name===idleClips[id]) || json.animations?.[0];
  json.animations=clip?[clip]:[];
  const usedSkins=new Set(json.nodes.filter(n=>n.skin!==undefined).map(n=>n.skin));
  const skinIndex=remapList(json,'skins',usedSkins);
  for(const node of json.nodes)if(node.skin!==undefined)node.skin=skinIndex(node.skin);
  const usedAccessors=new Set();
  for(const mesh of json.meshes)for(const primitive of mesh.primitives) {
    Object.values(primitive.attributes).forEach(i=>usedAccessors.add(i));
    if(primitive.indices!==undefined)usedAccessors.add(primitive.indices);
    for(const target of primitive.targets || [])Object.values(target).forEach(i=>usedAccessors.add(i));
  }
  for(const skin of json.skins)if(skin.inverseBindMatrices!==undefined)usedAccessors.add(skin.inverseBindMatrices);
  for(const animation of json.animations)for(const sampler of animation.samplers){usedAccessors.add(sampler.input);usedAccessors.add(sampler.output)}
  const accessorIndex=remapList(json,'accessors',usedAccessors);
  for(const mesh of json.meshes)for(const primitive of mesh.primitives) {
    for(const key of Object.keys(primitive.attributes))primitive.attributes[key]=accessorIndex(primitive.attributes[key]);
    if(primitive.indices!==undefined)primitive.indices=accessorIndex(primitive.indices);
    for(const target of primitive.targets || [])for(const key of Object.keys(target))target[key]=accessorIndex(target[key]);
  }
  for(const skin of json.skins)if(skin.inverseBindMatrices!==undefined)skin.inverseBindMatrices=accessorIndex(skin.inverseBindMatrices);
  for(const animation of json.animations)for(const sampler of animation.samplers){sampler.input=accessorIndex(sampler.input);sampler.output=accessorIndex(sampler.output)}
  return [...usedAccessors].sort((a,b)=>a-b);
}
async function generate(file,tier) {
  const original=await readFile(join(root,'source-assets/models',file));
  const {json,bin}=parse(original), source=structuredClone(json);
  const id=file.split('/').pop().replace('.glb','');
  let accessorOrigins;
  if(tier==='world'){bakeIdlePose(json,bin,id);accessorOrigins=pruneWorld(json,id)}
  const colorImages=new Set(), handColors=new Set();
  for(const material of json.materials || []) {
    for(const ref of [material.pbrMetallicRoughness?.baseColorTexture,material.emissiveTexture])if(ref) {
      const index=textureSource(json.textures[ref.index]);colorImages.add(index);
      if(/arm|hand|glove/i.test(material.name || ''))handColors.add(index);
    }
  }
  const replacements=new Map(), imageMetrics=[];
  for(let index=0;index<(json.images || []).length;index++) {
    const image=json.images[index], oldView=image.bufferView;
    assert(Number.isInteger(oldView),`Expected embedded image: ${file}`);
    const view=source.bufferViews[oldView];
    const bytes=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
    const isColor=colorImages.has(index), isHand=handColors.has(index);
    const limit=tier==='world'?(isColor?256:128):(isHand?1024:512);
    const quality=tier==='world'?82:isHand?95:90;
    const cacheKey=hash(bytes)+':'+limit+':'+(isColor?quality:'lossless');
    let encoded=imageCache.get(cacheKey);
    if(!encoded) {
      let pipeline=sharp(bytes).resize({width:limit,height:limit,fit:'inside',withoutEnlargement:true});
      // Data maps stay lossless after resizing, to protect normals and roughness.
      encoded=await pipeline.webp(isColor?{quality,alphaQuality:100,effort:5}:{lossless:true,effort:5}).toBuffer();
      imageCache.set(cacheKey,encoded);
    }
    const before=await sharp(bytes).metadata(), after=await sharp(encoded).metadata();
    replacements.set(oldView,encoded); image.mimeType='image/webp';
    for(const texture of json.textures || [])if(texture.source===index) {
      texture.extensions={...texture.extensions,EXT_texture_webp:{source:index}};delete texture.source;
    }
    imageMetrics.push({index,kind:isHand?'hand color':isColor?'color':'material data',before:[before.width,before.height],after:[after.width,after.height],bytes:encoded.length});
    if(tier==='full' && file.startsWith('animated/')) {
      const key=hash(encoded);
      const item={file,image:index,bytes:encoded.length};
      if(!duplicateCandidates.has(key))duplicateCandidates.set(key,[]);
      duplicateCandidates.get(key).push(item);
    }
  }
  json.extensionsUsed=[...new Set([...(json.extensionsUsed||[]),'EXT_texture_webp'])];
  json.extensionsRequired=[...new Set([...(json.extensionsRequired||[]),'EXT_texture_webp'])];
  // Source views can combine arm geometry and gun geometry. Repack only the
  // referenced accessor bytes for world guns; full first-person rigs stay intact.
  const originalViews=tier==='full'?source.bufferViews.map((_,i)=>i):[];
  let payloads, definitions;
  if(tier==='world') {
    payloads=[];definitions=[];
    json.accessors.forEach((accessor,index)=>{
      const originalAccessor=source.accessors[accessorOrigins[index]],view=source.bufferViews[originalAccessor.bufferView];
      const bytes=accessorBytes(source,bin,accessorOrigins[index]);
      accessor.bufferView=definitions.length;delete accessor.byteOffset;
      definitions.push({buffer:0,...(view.target?{target:view.target}:{}),byteLength:bytes.length});payloads.push(bytes);
    });
    for(const image of json.images) {
      const bytes=replacements.get(image.bufferView);assert(bytes);
      image.bufferView=definitions.length;definitions.push({buffer:0,byteLength:bytes.length});payloads.push(bytes);
    }
  } else {
    definitions=source.bufferViews;
    payloads=originalViews.map(old=>{const view=source.bufferViews[old];return replacements.get(old)||bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength)});
  }
  const chunks=[];let length=0;
  json.bufferViews=definitions.map((view,index)=>{
    const bytes=payloads[index];
    const packed={...view,byteOffset:length,byteLength:bytes.length};
    const padded=Buffer.alloc(align(bytes.length));bytes.copy(padded);chunks.push(padded);length+=padded.length;
    return packed;
  });
  json.buffers[0].byteLength=length;
  const rawJson=Buffer.from(JSON.stringify(json));const text=Buffer.alloc(align(rawJson.length),0x20);rawJson.copy(text);
  const output=Buffer.alloc(28+text.length+length);
  output.writeUInt32LE(0x46546c67,0);output.writeUInt32LE(2,4);output.writeUInt32LE(output.length,8);
  output.writeUInt32LE(text.length,12);output.writeUInt32LE(0x4e4f534a,16);text.copy(output,20);
  output.writeUInt32LE(length,20+text.length);output.writeUInt32LE(0x004e4942,24+text.length);Buffer.concat(chunks).copy(output,28+text.length);
  const verified=parse(output);
  if(tier==='full')for(const key of ['asset','accessors','animations','skins','meshes','materials','nodes','scenes','scene'])assert.equal(JSON.stringify(verified.json[key]),JSON.stringify(source[key]),`${file}: ${key} changed`);
  if(tier==='world')for(let index=0;index<accessorOrigins.length;index++)assert(accessorBytes(source,bin,accessorOrigins[index]).equals(accessorBytes(verified.json,verified.bin,index)),`World vertex/skin data changed: ${file}`);
  for(let index=0;index<originalViews.length;index++) {
    const old=originalViews[index];if(replacements.has(old))continue;
    const a=source.bufferViews[old],b=verified.json.bufferViews[index];
    assert(bin.subarray(a.byteOffset||0,(a.byteOffset||0)+a.byteLength).equals(verified.bin.subarray(b.byteOffset,b.byteOffset+b.byteLength)),`Non-image bytes changed: ${file}`);
  }
  const relative=tier==='world'?`world/${id}.glb`:file;
  const destination=join(root,'public/models',relative);await mkdir(dirname(destination),{recursive:true});await writeFile(destination,output);
  const current=await readFile(join(root,'current-assets/models',file));
  report.assets.push({file:relative,tier,currentBytes:current.length,previewBytes:output.length,sha256:hash(output),accessorOrigins,images:imageMetrics});
  console.log(`${relative}: ${(current.length/1048576).toFixed(2)} -> ${(output.length/1048576).toFixed(2)} MiB`);
}
for(const id of ids) { await generate(`animated/${id}.glb`,'full'); await generate(`animated/${id}.glb`,'world'); }
for(const file of ['props/bath_stool_bucket.glb','props/shoji_screen.glb','fparms/wrad-arms.glb'])await generate(file,'full');
for(const [sha256,members]of duplicateCandidates)if(members.length>1)report.duplicateTextures.push({sha256,members,potentialSavings:members.reduce((n,m)=>n+m.bytes,0)-members[0].bytes});
report.duplicatePotentialBytes=report.duplicateTextures.reduce((n,g)=>n+g.potentialSavings,0);
await writeFile(join(root,'preview-assets-report.json'),JSON.stringify(report,null,2)+'\n');
