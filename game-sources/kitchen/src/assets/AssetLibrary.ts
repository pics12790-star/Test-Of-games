import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

export type AssetInfo = {
  source: THREE.Object3D;
  height: number;
  bounds: THREE.Box3;
  animations: THREE.AnimationClip[];
};

/** Adapts the KayKit models to the game's existing station and ingredient names. */
export class AssetLibrary {
  private readonly assets = new Map<string, AssetInfo>();
  meshCount = 0;
  triangleCount = 0;

  async load(base: string, onProgress?: (fraction: number) => void): Promise<void> {
    const loader = new GLTFLoader();
    const cache = new Map<string, Promise<GLTF>>();
    const materials = new Map<string, THREE.Material>();
    let completed = 0;
    const get = (file: string) => {
      let request = cache.get(file);
      if (!request) {
        request = loader.loadAsync(base + file).then((gltf) => {
          completed += 1;
          onProgress?.(Math.min(0.95, completed / 35));
          gltf.scene.traverse((node) => {
            const mesh = node as THREE.Mesh;
            if (!mesh.isMesh) return;
            mesh.castShadow = mesh.receiveShadow = true;
            const share = (material: THREE.Material) => {
              const key = `${file.startsWith('restaurant/') ? 'restaurant' : file}:${material.name}`;
              const existing = materials.get(key);
              if (existing) return existing;
              const std = material as THREE.MeshStandardMaterial;
              if (std.isMeshStandardMaterial) std.roughness = Math.max(0.65, std.roughness);
              materials.set(key, material);
              return material;
            };
            mesh.material = Array.isArray(mesh.material) ? mesh.material.map(share) : share(mesh.material);
          });
          return gltf;
        });
        cache.set(file, request);
      }
      return request;
    };

    const definitions: [string, string, number, number, number][] = [
      ['counter_teal', 'kitchencounter_straight_A', 0.96, 0.9, 0.96],
      ['counter_coral', 'kitchencounter_straight_B', 0.96, 0.9, 0.96],
      ['counter_cream', 'kitchencounter_straight_A', 0.96, 0.9, 0.96],
      ['stove', 'stove_single', 0.94, 0.9, 0.94],
      ['sink', 'kitchencounter_sink', 0.96, 1.12, 0.96],
      ['crate_station', 'crate', 0.94, 0.7, 0.94],
      ['pot', 'pot_A', 0.66, 0.32, 0.5],
      ['pan', 'pan_A', 0.78, 0.09, 0.52],
      ['cutting_board', 'cuttingboard', 0.78, 0.04, 0.62],
      ['plate', 'plate', 0.5, 0.04, 0.5],
      ['bun', 'food_ingredient_bun', 0.32, 0.19, 0.32],
      ['bun_bottom', 'food_ingredient_bun_bottom', 0.32, 0.065, 0.32],
      ['bun_top', 'food_ingredient_bun_top', 0.32, 0.12, 0.32],
      ['patty_raw', 'food_ingredient_burger_uncooked', 0.3, 0.055, 0.3],
      ['patty_cooked', 'food_ingredient_burger_cooked', 0.3, 0.055, 0.3],
      ['patty_burnt', 'food_ingredient_burger_trash', 0.3, 0.055, 0.3],
      ['lettuce', 'food_ingredient_lettuce', 0.28, 0.23, 0.28],
      ['lettuce_chopped', 'food_ingredient_lettuce_chopped', 0.32, 0.05, 0.28],
      ['tomato', 'food_ingredient_tomato', 0.25, 0.22, 0.25],
      ['tomato_chopped', 'food_ingredient_tomato_slices', 0.29, 0.05, 0.27],
      ['bowl_soup', 'stew_bowl', 0.43, 0.22, 0.43],
      ['empty_bowl', 'bowl', 0.43, 0.22, 0.43],
      ['wall_shelf', 'kitchencabinet_half', 1.65, 0.48, 0.35],
      ['extinguisher', 'jar_D_large', 0.2, 0.37, 0.2],
    ];
    await Promise.all(definitions.map(async ([key, file, x, y, z]) => {
      const gltf = await get(`restaurant/${file}.gltf`);
      this.add(key, fit(gltf.scene.clone(true), x, y, z));
    }));

    const animationFiles = await Promise.all([
      get('characters/Rig_Medium_General.glb'),
      get('characters/Rig_Medium_MovementBasic.glb'),
    ]);
    // The model and animation packs share bone names. Keep animation roots in place:
    // character motion remains controlled by the game's collision/movement code.
    const clips = animationFiles.flatMap((gltf) => gltf.animations).filter((clip) => clip.name !== 'T-Pose');
    await Promise.all([['chef_player', 'Mage'], ['chef_bot', 'Ranger']].map(async ([key, file]) => {
      const gltf = await get(`characters/${file}.glb`);
      const model = cloneSkeleton(gltf.scene);
      const idle = clips.find((clip) => clip.name === 'Idle_A');
      if (idle) {
        const mixer = new THREE.AnimationMixer(model);
        mixer.clipAction(idle).play();
        mixer.update(0);
      }
      const group = new THREE.Group();
      model.scale.setScalar(0.62);
      group.add(model);
      this.add(key, group, clips);
    }));

    this.add('plate_stack', pile(this, 'plate', 5, 0.035));
    for (const [heap, item] of [
      ['heap_lettuce', 'lettuce'], ['heap_tomato', 'tomato'],
      ['heap_bun', 'bun'], ['heap_meat', 'patty_raw'],
    ]) {
      const group = new THREE.Group();
      for (const [x, z] of [[-0.2, -0.18], [0.16, -0.17], [-0.17, 0.18], [0.19, 0.18]]) {
        const food = this.clone(item);
        food.position.set(x, 0, z);
        food.rotation.y = x * 3;
        group.add(food);
      }
      this.add(heap, group);
    }

    // Restaurant Bits has no noodles. These small matching additions keep every
    // existing recipe usable without retaining the original Blender model pack.
    this.add('noodles', noodleBundle());
    this.add('heap_noodles', pile(this, 'noodles', 3, 0.06));
    const noodleBowl = this.clone('empty_bowl');
    for (let i = 0; i < 7; i += 1) {
      const noodle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 5, 16), mat('#e9be66'));
      noodle.rotation.x = Math.PI / 2 + i * 0.07;
      noodle.position.set(Math.cos(i * 2.4) * 0.05, 0.16 + i * 0.004, Math.sin(i * 2.4) * 0.04);
      noodleBowl.add(noodle);
    }
    this.add('bowl_noodles', noodleBowl);

    const serving = this.clone('counter_cream');
    const frame = new THREE.Group();
    frame.position.set(0, 0.9, -0.27);
    for (const x of [-0.43, 0.43]) box(frame, [0.07, 0.66, 0.07], [x, 0.33, 0], '#83604a');
    box(frame, [0.96, 0.08, 0.43], [0, 0.7, 0.12], '#e7ba78');
    for (let i = 0; i < 7; i += 1) box(frame, [0.135, 0.11, 0.04], [-0.405 + i * 0.135, 0.65, 0.32], i % 2 ? '#fff2d5' : '#b35446');
    serving.add(frame);
    this.add('serve_window', serving);

    const trash = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.67, 10), mat('#665b57'));
    barrel.position.y = 0.335;
    trash.add(barrel);
    box(trash, [0.66, 0.075, 0.66], [0, 0.7, 0], '#b1aaa0');
    box(trash, [0.31, 0.02, 0.27], [0, 0.745, 0], '#292e30');
    this.add('trash', trash);

    const sign = new THREE.Group();
    box(sign, [1.62, 0.88, 0.08], [0, 0.44, 0], '#80573a');
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.72), mat('#233d31'));
    face.name = 'chalkboard_face';
    face.position.set(0, 0.44, 0.045);
    sign.add(face);
    this.add('chalkboard', sign);

    const rack = new THREE.Group();
    box(rack, [1.55, 0.045, 0.045], [0, 0.35, 0.08], '#65534a');
    for (const x of [-0.4, 0.4]) {
      const pan = this.clone('pan');
      pan.scale.setScalar(0.55);
      pan.rotation.x = Math.PI / 2;
      pan.position.set(x, 0.06, 0.08);
      rack.add(pan);
    }
    this.add('pan_rack', rack);
    this.meshCount = this.triangleCount = 0;
    for (const { source } of this.assets.values()) source.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      this.meshCount += 1;
      this.triangleCount += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    });
    onProgress?.(1);
  }

  private add(name: string, source: THREE.Object3D, animations: THREE.AnimationClip[] = []): void {
    source.name = name;
    source.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(source);
    this.assets.set(name, { source, height: bounds.max.y, bounds, animations });
  }

  has(name: string): boolean { return this.assets.has(name); }

  info(name: string): AssetInfo {
    const info = this.assets.get(name);
    if (!info) throw new Error(`Missing KayKit asset "${name}"`);
    return info;
  }

  height(name: string): number { return this.info(name).height; }

  clone(name: string): THREE.Object3D {
    const info = this.info(name);
    const copy = info.animations.length ? cloneSkeleton(info.source) : info.source.clone(true);
    copy.name = name;
    return copy;
  }

  names(): string[] { return [...this.assets.keys()]; }
}

function fit(model: THREE.Object3D, width: number, height: number, depth: number): THREE.Group {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const centre = bounds.getCenter(new THREE.Vector3());
  const group = new THREE.Group();
  model.position.set(-centre.x, -bounds.min.y, -centre.z);
  group.add(model);
  group.scale.set(width / Math.max(size.x, 0.001), height / Math.max(size.y, 0.001), depth / Math.max(size.z, 0.001));
  // Keep scaling inside an unscaled wrapper: callers animate/position the asset root.
  const root = new THREE.Group();
  root.add(group);
  return root;
}

function mat(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
}

function box(group: THREE.Group | THREE.Object3D, size: [number, number, number], position: [number, number, number], color: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat(color));
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function pile(lib: AssetLibrary, name: string, count: number, step: number): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < count; i += 1) {
    const item = lib.clone(name);
    item.position.y = i * step;
    group.add(item);
  }
  return group;
}

function noodleBundle(): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 9; i += 1) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), mat('#e9be66'));
    strand.rotation.z = Math.PI / 2;
    strand.position.set(0, 0.018 + Math.floor(i / 3) * 0.022, (i % 3 - 1) * 0.03);
    group.add(strand);
  }
  const band = box(group, [0.09, 0.082, 0.11], [0, 0.045, 0], '#a94f49');
  band.rotation.x = 0.03;
  return group;
}
