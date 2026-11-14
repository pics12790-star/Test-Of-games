import * as THREE from 'three';
import type {TrackDefinition} from '../../core/types';
import {smoothstep,trackDelta} from '../../core/math';
const nextColor = new THREE.Color();
export function regionGround(def:TrackDefinition,t:number,out:THREE.Color):THREE.Color {
  const regions=def.regions!;
  const i=Math.max(0,regions.findIndex(r=>t>=r.start&&t<r.end));
  const region=regions[i];out.setHex(region.palette.ground);
  const boundary=trackDelta(region.start,t);
  if(boundary>=0&&boundary<.035) {
    const previous=regions[(i+regions.length-1)%regions.length];
    nextColor.setHex(previous.palette.ground);
    out.lerp(nextColor,1-smoothstep(0,.035,boundary));
  }
  return out;
}
