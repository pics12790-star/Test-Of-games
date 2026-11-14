// WRAD ARMS by wriks, CC0. Original asset and licence: models/fparms/WRAD-SOURCE.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { assetUrl } from './data/asseturl.js';

let template, loading;
export function preloadWradArms() {
  return loading ||= new GLTFLoader().loadAsync(assetUrl('models/fparms/wrad-arms.glb'))
    .then(g => { template = g.scene; }).catch(e => console.warn('FPS arms load failed', e));
}

export function buildWradArms() {
  if (!template) return null;
  const model = clone(template), group = new THREE.Group();
  group.add(model);
  const bone = name => model.getObjectByName(name.replaceAll('.', ''));
  const rArm=bone('bicep.r'), rFore=bone('forearm.r'), rHand=bone('wrist.r');
  const lArm=bone('bicep.l'), lFore=bone('forearm.l'), lHand=bone('wrist.l');
  if (![rArm,rFore,rHand,lArm,lFore,lHand].every(Boolean)) return null;
  model.updateMatrixWorld(true);
  const V = b => b.getWorldPosition(new THREE.Vector3());
  const scale = .25 / V(rFore).distanceTo(V(rHand));
  model.scale.setScalar(scale);
  group.position.set(0, -.19, -.08);
  model.traverse(o => {
    if (!o.isMesh) return;
    const source=o.material;
    o.material=new THREE.MeshStandardMaterial({map:source.map,color:0xcbb69d,roughness:.85,metalness:0});
    o.castShadow=false; o.frustumCulled=false;
  });
  const bind=[];
  model.traverse(b => { if (b.isBone) bind.push({bone:b,q:b.quaternion.clone()}); });
  const curl = new THREE.Quaternion(), axis = new THREE.Vector3(0,0,1);
  function resetPose() {
    for (const {bone,q} of bind) {
      bone.quaternion.copy(q);
      const match=/^finger_(index|middle|ring|pinky)([123])([rl])$/.exec(bone.name);
      if (match) {
        const amount=[.95,1.1,.75][+match[2]-1];
        bone.quaternion.multiply(curl.setFromAxisAngle(axis,match[3]==='l'?amount:-amount));
      }
      if (/^finger_thumb[123][rl]$/.test(bone.name)) bone.quaternion.multiply(curl.setFromAxisAngle(axis,bone.name.endsWith('l')?.5:-.5));
    }
    model.updateMatrixWorld(true);
  }
  resetPose(); group.updateMatrixWorld(true);
  const palmR=new THREE.Vector3(0,.45,0), palmL=palmR.clone();
  const reach=(a,f,h,p)=>V(a).distanceTo(V(f))+V(f).distanceTo(V(h))+p.clone().applyMatrix4(h.matrixWorld).distanceTo(V(h));
  // Palm normals face the grip / underside of the fore-end; fingers curl around it.
  const qFixR=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0)));
  const qFixL=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0,-1,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,0,-1)));
  return {
    source:'wrad',baseZ:-.08,group,model,mixer:{setTime:resetPose},head:null,legs:[],
    chainR:{bones:[rArm,rFore],end:rHand,endOffset:palmR},
    chainL:{bones:[lArm,lFore],end:lHand,endOffset:palmL},
    reachR:reach(rArm,rFore,rHand,palmR),reachL:reach(lArm,lFore,lHand,palmL),
    qFixR,qFixL,gripRotationR:[0,0,0],gripRotationL:[0,0,0],
    offsetsInMetres:true,gripOffsetR:[-.025,-.035,-.02],gripOffsetL:[0,-.025,0],
    _tgtR:new THREE.Vector3(),_tgtL:new THREE.Vector3(),_errR:0,_errL:0,
    gripError(){return {r:this._errR,l:this._errL}},
  };
}
