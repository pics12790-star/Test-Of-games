import * as THREE from 'three';

export const TEAM_CLOTHING = Object.freeze({ E: '#497db8', B: '#a84b51' });

export function tintTeamClothing(mesh, team) {
  if (!mesh.isSkinnedMesh || !TEAM_CLOTHING[team]) return;
  const geometry = mesh.geometry;
  if (!geometry.getAttribute('teamClothingMask')) {
    const indices = geometry.getAttribute('skinIndex');
    const weights = geometry.getAttribute('skinWeight');
    if (!indices || !weights) return;
    const clothingBones = mesh.skeleton.bones.map(bone => /spine|chest|upperarm|forearm|lowerarm/i.test(bone.name));
    const mask = new Float32Array(indices.count);
    const channels = ['getX', 'getY', 'getZ', 'getW'];
    for (let vertex = 0; vertex < indices.count; vertex++) {
      let weight = 0;
      for (const channel of channels) {
        if (clothingBones[indices[channel](vertex)]) weight += weights[channel](vertex);
      }
      mask[vertex] = THREE.MathUtils.smoothstep(weight, .15, .85);
    }
    geometry.setAttribute('teamClothingMask', new THREE.BufferAttribute(mask, 1));
  }
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    const previous = material.onBeforeCompile;
    const previousKey = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = shader => {
      previous?.(shader);
      shader.uniforms.teamClothingColor = { value: new THREE.Color(TEAM_CLOTHING[team]) };
      shader.vertexShader = 'attribute float teamClothingMask; varying float vTeamClothingMask;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTeamClothingMask = teamClothingMask;');
      shader.fragmentShader = 'uniform vec3 teamClothingColor; varying float vTeamClothingMask;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float clothLuma = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
        vec3 clothColor = teamClothingColor * (.18 + clothLuma * 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, clothColor, vTeamClothingMask * .72);`);
    };
    material.customProgramCacheKey = () => previousKey() + '|team-clothing-v1';
    material.needsUpdate = true;
  }
}
