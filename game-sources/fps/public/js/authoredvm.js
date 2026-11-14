import * as THREE from 'three';
import { ANIMATED, instantiateAnimated, preloadAnimatedAssets, hasAnimatedAsset } from './animated-assets.js';
export const AUTHORED_VM_ENABLED = true;
export const AUTHORED_VM_MODELS = Object.fromEntries(Object.keys(ANIMATED).map(id=>[id,'supplied GLB']));
export const vmFonteDe = id => ({chave:id});
export const preloadAuthoredFamilies = preloadAnimatedAssets;

export function createAuthoredViewModels(parent, onReady = () => {}, profile = {}) {
  const entries=new Map(), pending=new Map();let current='', disposed=false, statusId='';
  const rot=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
  function addEntry(id) {
    if(entries.has(id))return entries.get(id);
    if(disposed || !hasAnimatedAsset(id))return null;
    const asset=instantiateAnimated(id),mount=new THREE.Group(),motion=new THREE.Group();
    mount.add(motion);motion.add(asset.model);parent.add(mount);mount.visible=false;
    asset.model.scale.setScalar(asset.scale);asset.model.quaternion.premultiply(rot);
    const grip=asset.grip.clone().multiplyScalar(asset.scale).applyQuaternion(rot);
    const sight=asset.sight.clone().multiplyScalar(asset.scale).applyQuaternion(rot);
    const hip=new THREE.Vector3(id==='knife'?.22:.16,-.25,-.34).sub(grip);
    const aim=new THREE.Vector3(-sight.x,-sight.y-.003,hip.z);
    const entry={...asset,id,key:id,mount,motion,hip,aim,aimK:0,state:'idle',elapsed:0,duration:0,action:null,clip:null};
    entries.set(id,entry); sample(entry,'idle'); return entry;
  }
  function sample(e,type,progress=0,empty=false) {
    const def=ANIMATED[e.id],kind=type==='reload'&&empty&&def.empty?'empty':type;
    const span=def[kind],name=def[kind+'Clip']||def.idleClip;
    const clip=e.clips.find(c=>c.name===name)||e.clips[0];
    if(e.clip!==clip){e.mixer.stopAllAction();e.action=e.mixer.clipAction(clip);e.action.setLoop(THREE.LoopOnce,1);e.action.clampWhenFinished=true;e.action.play();e.clip=clip}
    const time=type==='idle'?def.idle:span?THREE.MathUtils.lerp(span[0],span[1],Math.min(1,progress)):def.idle;
    e.action.enabled=true;e.action.paused=false;e.action.time=time;e.mixer.update(0);
    e.model.updateMatrixWorld(true);
  }
  function play(id,state,duration,empty=false) {
    const e=entries.get(id);if(!e)return;
    e.state=state;e.elapsed=0;e.duration=Math.max(.05,duration);e.empty=empty;sample(e,state,0,empty);
  }
  for(const id of Object.keys(ANIMATED))if(hasAnimatedAsset(id))addEntry(id);
  function ensure(id) {
    if(entries.has(id))return Promise.resolve(true);
    if(disposed || !ANIMATED[id])return Promise.resolve(false);
    statusId=id;profile.onLoadState?.(id,'loading');
    if(pending.has(id))return pending.get(id);
    const request=preloadAnimatedAssets([id]).then(()=>{
      if(disposed)return false;
      addEntry(id);
      if(statusId===id)profile.onLoadState?.(id,'ready');
      if(current===id){select(id);onReady(id)}
      return true;
    }).catch(error=>{
      if(!disposed && statusId===id)profile.onLoadState?.(id,'error');
      throw error;
    }).finally(()=>pending.delete(id));
    pending.set(id,request);return request;
  }
  function select(id) {
    const changed=current!==id;current=id;
    if(!entries.has(id) && ANIMATED[id]) {
      ensure(id).catch(()=>{});
      for(const e of entries.values())e.mount.visible=false;
      return false;
    }
    statusId='';profile.onLoadState?.(id,'ready');
    for(const [key,e]of entries){
      e.mount.visible=key===id;
      if(changed){e.state='idle';sample(e,'idle');if(key===id)e.aimK=0}
    }
    return entries.has(id);
  }
  return {
    ensure,
    cancelPending(){statusId='';profile.onLoadState?.('', 'ready')},
    active:id=>entries.has(id),entry:id=>entries.get(id),state:id=>entries.get(id)?.state,
    setProfile(){},fov(){return 64},
    setWeapon(id){
      if(disposed)return false;
      return select(id);
    },
    setAim(id,k){const e=entries.get(id);if(e)e.aimK=k},
    draw(id,duration){play(id,'draw',duration)},
    reload(id,duration,empty){play(id,'reload',duration,empty)},
    shoot(id){const d=ANIMATED[id];if(d)play(id,'fire',id==='knife'?.45:id==='awp'?1.3:id==='shotgun'?.7:id==='pistol'?.16:.12)},
    inspect(){},
    update(dt,context={}){
      const e=entries.get(current);if(!e||disposed)return;
      if(e.state!=='idle'){
        e.elapsed+=dt;
        if(e.elapsed>=e.duration){e.state='idle';sample(e,'idle')}
        else sample(e,e.state,e.elapsed/e.duration,e.empty);
      }
      const aim=e.state==='reload'||e.id==='knife'?0:e.aimK;
      e.mount.position.lerpVectors(e.hip,e.aim,aim);
      const sway=context.sway;
      e.motion.position.set((sway?.pos.x||0)*.3,(sway?.pos.y||0)*.3,(sway?.pos.z||0)*.15);
      e.motion.rotation.set((sway?.rot.x||0)*.2,(sway?.rot.y||0)*.2,(sway?.rot.z||0)*.2);
      e.mount.updateMatrixWorld(true);
    },
    muzzleVm(id){const e=entries.get(id);return e?.muzzleNode.getWorldPosition(new THREE.Vector3())||null},
    dispose(){
      statusId='';profile.onLoadState?.('', 'ready');
      disposed=true;
      for(const e of entries.values()){
        e.mixer.stopAllAction();e.mixer.uncacheRoot(e.model);
        const skeletons=new Set();
        e.model.traverse(o=>{if(o.geometry?.userData.animatedArmOwned)o.geometry.dispose();if(o.isSkinnedMesh)skeletons.add(o.skeleton)});
        for(const skeleton of skeletons)skeleton.dispose();
        parent.remove(e.mount);
      }
      entries.clear();
    },
  };
}
