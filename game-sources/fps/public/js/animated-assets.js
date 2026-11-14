// Complete weapon-and-arm rigs supplied by the user. See models/animated/CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { assetUrl } from './data/asseturl.js';

export const ANIMATED = {
  ak: { length:.88, idle:0, fire:[0,.3], reload:[3.267,5.1], empty:[.333,3.233], draw:[5.133,6.6] },
  m4: { length:.84, idle:8.32, idleClip:'Fire', fire:[7.534,7.72], fireClip:'Fire', reload:[.034,3.66], reloadClip:'Reload', empty:[3.701,7.49], emptyClip:'Reload_Empty', draw:[8.967,9.99], drawClip:'Draw' },
  scar: { length:.90, idle:0, fire:[0,.3], reload:[.333,2.233], empty:[2.267,4.5], draw:[4.533,5.9] },
  mp5: { length:.66, idle:3.56, idleClip:'Shoot', fire:[3.367,3.56], fireClip:'Shoot', reload:[.034,3.33], reloadClip:'Reload', draw:[4.167,4.66], drawClip:'Draw' },
  shotgun: { length:1, idle:0, fire:[0,.833], reload:[.866,2.4], draw:[2.433,3.4] },
  awp: { length:1.15, idle:0, fire:[0,2.1], reload:[2.133,3.833], draw:[3.866,4.6] },
  pistol: { length:.26, idle:0, fire:[0,.4], reload:[2.866,5], empty:[.433,2.833], draw:[5.033,6.433] },
  knife: { length:.30, idle:0, fire:[1.367,2], draw:[3.433,4.166] },
};
const loaded = new Map(), worldLoaded = new Map(), loader = new GLTFLoader();
const fullRequests = new Map(), worldRequests = new Map();
export const hasAnimatedAsset = id => loaded.has(id);
function loadAssets(ids, world) {
  const cache = world ? worldLoaded : loaded, requests = world ? worldRequests : fullRequests;
  return Promise.all([...new Set(ids)].map(id => {
    if (!ANIMATED[id]) return Promise.reject(new Error(`Unknown weapon ${id}`));
    if (cache.has(id)) return cache.get(id);
    if (requests.has(id)) return requests.get(id);
    const request = loader.loadAsync(assetUrl(`models/${world ? 'world' : 'animated'}/${id}.glb`)).then(gltf => {
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled=false; o.castShadow=false;
      for (const m of Array.isArray(o.material)?o.material:[o.material]) {
        if (m.isMeshStandardMaterial) { m.roughness=Math.max(.45,m.roughness); m.metalness=Math.min(.65,m.metalness); }
      }
    });
      cache.set(id,gltf);
      return gltf;
    }).catch(error => { requests.delete(id); throw error; });
    requests.set(id,request);
    return request;
  }));
}
export const preloadAnimatedAssets = (ids = Object.keys(ANIMATED)) => loadAssets(ids,false);
export const preloadWorldAssets = (ids = Object.keys(ANIMATED)) => loadAssets(ids,true);
export function poseAsset(model, clips, id) {
  const def=ANIMATED[id], mixer=new THREE.AnimationMixer(model);
  if(!clips.length){model.updateMatrixWorld(true);return mixer} // baked static world pose
  const action=mixer.clipAction(clips.find(c=>c.name===def.idleClip)||clips[0]);
  action.play(); action.time=def.idle; mixer.update(0); model.updateMatrixWorld(true);
  return mixer;
}
export const isArmMesh = mesh => /arm|hand|glove/i.test(mesh.name) || (Array.isArray(mesh.material)?mesh.material:[mesh.material]).some(m=>/arms|hand|glove/i.test(m.name));

// Extend the rear forearms behind the camera, preserving original weights/UVs.
// This prevents the cropped source-arm ends appearing while aiming down sights.
function extendArmEnds(mesh, scale, wrists) {
  if(!mesh.isSkinnedMesh)return;
  const geo=mesh.geometry,out=geo.clone(),skin=new THREE.Matrix4(),part=new THREE.Matrix4();
  const point=new THREE.Vector3(),world=new THREE.Vector3(),inv=mesh.matrixWorld.clone().invert();
  const delta=new THREE.Vector3(0,-.10/scale,-.65/scale).applyMatrix4(inv).sub(new THREE.Vector3().applyMatrix4(inv));
  let extended=0;mesh.skeleton.update();
  for(let i=0;i<geo.attributes.position.count;i++){
    mesh.getVertexPosition(i,point);world.copy(point).applyMatrix4(mesh.matrixWorld);
    let leftWeight=0,rightWeight=0;
    for(let k=0;k<4;k++){
      const bone=mesh.skeleton.bones[geo.attributes.skinIndex.array[i*4+k]],weight=geo.attributes.skinWeight.array[i*4+k];
      if(/^(L_|Left)/.test(bone.name))leftWeight+=weight;
      if(/^(R_|Right)/.test(bone.name))rightWeight+=weight;
    }
    const wristZ=leftWeight>rightWeight?wrists.l:wrists.r;
    const amount=THREE.MathUtils.clamp((wristZ-.10/scale-world.z)/(.15/scale),0,1);
    if(amount<=0)continue;
    skin.elements.fill(0);
    for(let k=0;k<4;k++){
      const bone=geo.attributes.skinIndex.array[i*4+k],weight=geo.attributes.skinWeight.array[i*4+k];
      part.fromArray(mesh.skeleton.boneMatrices,bone*16);
      for(let j=0;j<16;j++)skin.elements[j]+=part.elements[j]*weight;
    }
    skin.premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix);
    point.addScaledVector(delta,amount).applyMatrix4(skin.invert());
    out.attributes.position.setXYZ(i,point.x,point.y,point.z);extended++;
  }
  out.computeVertexNormals();out.computeBoundingSphere();out.userData.animatedArmOwned=true;mesh.geometry=out;
  mesh.userData.extendedArmVertices=extended;
}
export function instantiateAnimated(id, worldOnly=false) {
  const source=(worldOnly ? worldLoaded.get(id) : loaded.get(id)); if(!source) throw Error(`Weapon ${id} was not preloaded (${worldOnly ? 'world' : 'first person'})`);
  const model=clone(source.scene), mixer=poseAsset(model,source.animations,id);
  let wrist, leftWrist, main, largestGun;
  model.traverse(o=>{
    if((o.isBone || worldOnly) && /^(R_wrist_|RightHand_\d|RightHand1_)/.test(o.name)) wrist ||= o;
    if((o.isBone || worldOnly) && /^(L_wrist_|LeftHand_\d|LeftHand1_)/.test(o.name)) leftWrist ||= o;
    if(o.isMesh && !isArmMesh(o) && /^(base_|Main_|main_|knife_)/i.test(o.name)) main ||= o;
    if(o.isMesh&&!isArmMesh(o)&&(!largestGun||o.geometry.attributes.position.count>largestGun.geometry.attributes.position.count))largestGun=o;
  });
  const points=[], v=new THREE.Vector3(), box=new THREE.Box3();
  model.traverse(o=>{
    if(!o.isMesh||isArmMesh(o))return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++) {
      const point=o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).clone();
      points.push(point);box.expandByPoint(point);
    }
  });
  const size=box.getSize(new THREE.Vector3());
  const scale=ANIMATED[id].length/(id==='knife'?Math.max(size.x,size.y,size.z):size.z||1);
  const grip=wrist?wrist.getWorldPosition(new THREE.Vector3()):box.getCenter(new THREE.Vector3());
  const wrists={r:grip.z,l:leftWrist?.getWorldPosition(new THREE.Vector3()).z??grip.z};
  if(!worldOnly)model.traverse(o=>{if(o.isMesh&&isArmMesh(o))extendArmEnds(o,scale,wrists)});
  const muzzle=new THREE.Vector3();let count=0;
  for(const p of points)if(p.z>box.max.z-(box.max.z-box.min.z)*.015){muzzle.add(p);count++}
  if(count)muzzle.divideScalar(count);else muzzle.copy(box.max);
  const sight=new THREE.Vector3(muzzle.x,box.max.y,muzzle.z*.2+grip.z*.8);
  const receiver=points.filter(p=>p.z>grip.z&&p.z<grip.z+(muzzle.z-grip.z)*.45);
  if(receiver.length){const top=Math.max(...receiver.map(p=>p.y));const crest=receiver.filter(p=>p.y>top-.008/scale);sight.set(crest.reduce((s,p)=>s+p.x,0)/crest.length,top,grip.z+(muzzle.z-grip.z)*.2)}
  const muzzleNode=new THREE.Object3D();main ||= largestGun||model;
  if(main.isSkinnedMesh){
    const influence=new Map(),{skinIndex,skinWeight}=main.geometry.attributes;
    for(let i=0;i<skinIndex.count;i++)for(let j=0;j<4;j++){
      const index=skinIndex.array[i*4+j],weight=skinWeight.array[i*4+j];influence.set(index,(influence.get(index)||0)+weight);
    }
    const strongest=[...influence].sort((a,b)=>b[1]-a[1])[0]?.[0];main=main.skeleton.bones[strongest]||main;
  }
  muzzleNode.position.copy(main.worldToLocal(muzzle.clone()));main.add(muzzleNode);
  return {model,mixer,clips:source.animations,scale,grip,sight,muzzleNode,box};
}
// A static gun-only pose for bots and spawn racks; arms never enter the world model.
export function animatedWorldModel(id) {
  const asset=instantiateAnimated(id,true), result=new THREE.Group();
  asset.model.traverse(o=>{
    if(!o.isMesh||isArmMesh(o))return;
    const geometry=o.geometry.clone();
    if(o.isSkinnedMesh){const point=new THREE.Vector3();for(let i=0;i<geometry.attributes.position.count;i++){o.getVertexPosition(i,point);geometry.attributes.position.setXYZ(i,point.x,point.y,point.z)}geometry.computeVertexNormals()}
    geometry.applyMatrix4(o.matrixWorld);
    geometry.translate(-asset.grip.x,-asset.grip.y,-asset.grip.z);
    geometry.scale(asset.scale,asset.scale,asset.scale);
    const mesh=new THREE.Mesh(geometry,o.material);mesh.name=o.name;result.add(mesh);
  });
  asset.mixer.stopAllAction();return result;
}
