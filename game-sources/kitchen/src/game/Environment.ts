import * as THREE from 'three';
import type { AssetLibrary } from '../assets/AssetLibrary';
import { createChalkboardTexture, createFloorTexture, createPlankTexture, createWallTexture } from '../assets/Textures';
import { GRID_H, GRID_W } from './Layout';

export const WALL_HEIGHT = 2.65;
export const BACK_Z = -GRID_H / 2;
export const SIDE_X = GRID_W / 2;

export function buildEnvironment(lib: AssetLibrary): THREE.Group {
  const env = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({ color: '#745039', roughness: 0.9 });
  const brass = new THREE.MeshStandardMaterial({ color: '#8b6b3c', roughness: 0.65, metalness: 0.3 });
  const planks = createPlankTexture();
  planks.repeat.set(GRID_W / 3, GRID_H / 3);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(GRID_W + 1, GRID_H + 0.9), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.9 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.025;
  outer.receiveShadow = true;
  env.add(outer);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GRID_W, GRID_H), new THREE.MeshStandardMaterial({ map: createFloorTexture(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  env.add(floor);

  const back = new THREE.Mesh(new THREE.BoxGeometry(GRID_W + 0.4, WALL_HEIGHT, 0.22), new THREE.MeshStandardMaterial({ map: createWallTexture(GRID_W, WALL_HEIGHT), roughness: 0.95 }));
  back.position.set(0, WALL_HEIGHT / 2, BACK_Z - 0.11);
  env.add(back);
  // Low side walls keep the pass, sinks and all work surfaces in view.
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.88, GRID_H), new THREE.MeshStandardMaterial({ map: createWallTexture(GRID_H, 0.88), roughness: 0.95 }));
    wall.position.set(side * (SIDE_X + 0.1), 0.44, 0);
    env.add(wall);
    addBox(env, [0.28, 0.12, GRID_H + 0.2], [side * (SIDE_X + 0.1), 0.94, 0], timber);
  }
  for (const x of [-SIDE_X, -4.25, 0, 4.25, SIDE_X]) addBox(env, [0.14, WALL_HEIGHT + 0.12, 0.28], [x, WALL_HEIGHT / 2, BACK_Z], timber);
  addBox(env, [GRID_W + 0.5, 0.18, 0.34], [0, WALL_HEIGHT, BACK_Z], timber);
  addBox(env, [GRID_W + 0.3, 0.12, 0.26], [0, 1.22, BACK_Z], timber);

  const place = (name: string, x: number, y: number) => {
    const item = lib.clone(name);
    item.position.set(x, y, BACK_Z + 0.07);
    env.add(item);
    return item;
  };
  const board = place('chalkboard', 0, 1.55);
  board.position.z += 0.15;
  const face = board.getObjectByName('chalkboard_face') as THREE.Mesh | undefined;
  if (face) face.material = new THREE.MeshStandardMaterial({ map: createChalkboardTexture(), roughness: 0.95 });
  place('wall_shelf', -3.6, 1.6);
  place('wall_shelf', 3.6, 1.6);
  place('pan_rack', -6.65, 1.75);
  place('pan_rack', 6.65, 1.75);

  for (const x of [-5.2, 5.2]) {
    const lantern = new THREE.Group();
    lantern.position.set(x, 1.92, BACK_Z + 0.3);
    addBox(lantern, [0.1, 0.18, 0.32], [0, 0.3, -0.1], timber);
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.34, 6), new THREE.MeshStandardMaterial({ color: '#ffcd72', emissive: '#e9a246', emissiveIntensity: 1.2, roughness: 0.5 }));
    lantern.add(light);
    for (const y of [-0.2, 0.2]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 6), brass);
      rim.position.y = y;
      lantern.add(rim);
    }
    for (const sx of [-1, 1]) addBox(lantern, [0.035, 0.38, 0.035], [sx * 0.14, 0, 0.08], brass);
    env.add(lantern);
  }
  // Labels sit in the walk lanes, outside worktops and food placement anchors.
  for (const side of [-1, 1]) {
    floorLabel(env, side < 0 ? 'YOUR KITCHEN' : 'MASTER CHEF’S KITCHEN', side * 4.8, 2.4, 2.7, side < 0 ? '#436451' : '#855a47');
    floorLabel(env, 'CHOP', side * 3.65, 1.25, 1.1, '#675343');
    floorLabel(env, 'FRY  ·  BOIL', side * 4.4, -2.8, 2.25, '#675343');
  }
  floorLabel(env, 'PANTRY', 0, 1.45, 1.35, '#755e42');
  env.traverse((node) => { if ((node as THREE.Mesh).isMesh) (node as THREE.Mesh).receiveShadow = true; });
  return env;
}

export function buildLights(scene: THREE.Scene): THREE.DirectionalLight {
  scene.background = new THREE.Color('#c4b19a');
  scene.fog = new THREE.Fog('#c4b19a', 28, 52);
  scene.add(new THREE.HemisphereLight('#fff3da', '#9b8b78', 1.65));
  const key = new THREE.DirectionalLight('#fff0d6', 2.1);
  key.position.set(-5, 14, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { near: 1, far: 40, left: -11, right: 11, top: 9, bottom: -9 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#eddac0', 0.4);
  rim.position.set(8, 6, -6);
  scene.add(rim);
  for (const x of [-5.2, 5.2]) {
    const lantern = new THREE.PointLight('#ffc77b', 3, 5.5, 2);
    lantern.position.set(x, 1.9, BACK_Z + 0.6);
    scene.add(lantern);
  }
  return key;
}

function addBox(root: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  root.add(mesh);
}

function floorLabel(root: THREE.Group, text: string, x: number, z: number, width: number, color: string): void {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.min(96, Math.floor(430 / Math.max(text.length * 0.58, 1)))}px Cinzel, Georgia, serif`;
  ctx.fillText(text, 256, 48);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 96 / 512), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.8 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.012, z);
  root.add(mesh);
}
