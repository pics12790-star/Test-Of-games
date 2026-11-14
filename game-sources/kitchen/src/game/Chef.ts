import * as THREE from 'three';
import type { AssetLibrary } from '../assets/AssetLibrary';
import type { ItemVisuals } from '../assets/ItemVisuals';
import { createChefRingTexture } from '../assets/Textures';
import { itemVisualKey, type Item } from './Items';
import { tileToWorld, worldToTile } from './Layout';
import type { Station } from './Stations';

export type ChefId = 'player' | 'bot';

export type ChefIntent = {
  moveX: number;
  moveZ: number;
  interact: boolean;
  work: boolean;
  dash: boolean;
};

export type ChefTuning = {
  speed: number;
  acceleration: number;
  dashSpeed: number;
};

export type CollisionWorld = {
  isSolid(x: number, z: number): boolean;
  stationAt(x: number, z: number): Station | null;
};

export const CHEF_RADIUS = 0.3;
const DASH_TIME = 0.16;
const DASH_COOLDOWN = 0.55;

export class Chef {
  readonly group = new THREE.Group();
  readonly position = this.group.position;
  readonly velocity = new THREE.Vector2();
  readonly facing = new THREE.Vector2(0, 1);
  readonly intent: ChefIntent = { moveX: 0, moveZ: 0, interact: false, work: false, dash: false };
  held: Item | null = null;
  target: Station | null = null;
  working = false;
  dashing = false;
  /** Seconds since last successful dash start, used for puff VFX. */
  dashStarted = false;

  private readonly pivot = new THREE.Group();
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private activeClip = '';
  private readonly arms: { side: number; upper: THREE.Object3D; lower: THREE.Object3D; hand: THREE.Object3D }[] = [];
  private readonly holdAnchor = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private heldVisual: THREE.Object3D | null = null;
  private heldKey = '';
  private yaw = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private squash = 0;
  private workPhase = 0;
  private readonly tmpDir = new THREE.Vector2();
  private readonly spawn = new THREE.Vector3();

  constructor(
    readonly id: ChefId,
    readonly name: string,
    lib: AssetLibrary,
    private readonly visuals: ItemVisuals,
    spawnTile: { x: number; z: number },
    ringColor: string,
  ) {
    const asset = id === 'player' ? 'chef_player' : 'chef_bot';
    this.model = lib.clone(asset);
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of lib.info(asset).animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    for (const [suffix, side] of [['l', 1], ['r', -1]] as const) {
      const upper = this.model.getObjectByName(`upperarm.${suffix}`);
      const lower = this.model.getObjectByName(`lowerarm.${suffix}`);
      const hand = this.model.getObjectByName(`hand.${suffix}`);
      if (upper && lower && hand) this.arms.push({ side, upper, lower, hand });
    }
    this.pivot.add(this.model);
    this.group.add(this.pivot);
    this.holdAnchor.position.set(0, 0.64, 0.39);
    this.pivot.add(this.holdAnchor);

    this.ring = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.05),
      new THREE.MeshBasicMaterial({ map: createChefRingTexture(ringColor), transparent: true, depthWrite: false }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.012;
    this.ring.renderOrder = 1;
    this.group.add(this.ring);

    tileToWorld(spawnTile.x, spawnTile.z, this.spawn);
    this.reset();
    this.playAnimation('Idle_A');
    this.mixer.update(0);
  }

  reset(): void {
    this.position.copy(this.spawn);
    this.velocity.set(0, 0);
    this.facing.set(0, 1);
    this.yaw = 0;
    this.held = null;
    this.target = null;
    this.working = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.syncHeld();
    this.pivot.rotation.set(0, 0, 0);
    this.playAnimation('Idle_A');
    this.mixer.update(0);
  }

  clearIntent(): void {
    this.intent.moveX = 0;
    this.intent.moveZ = 0;
    this.intent.interact = false;
    this.intent.work = false;
    this.intent.dash = false;
  }

  update(delta: number, world: CollisionWorld, tuning: ChefTuning, other: Chef | null): void {
    const input = this.tmpDir.set(this.intent.moveX, this.intent.moveZ);
    if (input.lengthSq() > 1) input.normalize();

    this.dashStarted = false;
    this.dashCooldown = Math.max(0, this.dashCooldown - delta);
    if (this.intent.dash && this.dashCooldown <= 0) {
      this.dashTimer = DASH_TIME;
      this.dashCooldown = DASH_COOLDOWN;
      this.dashStarted = true;
    }
    this.dashing = this.dashTimer > 0;
    if (this.dashTimer > 0) {
      this.dashTimer -= delta;
      this.velocity.set(this.facing.x * tuning.dashSpeed, this.facing.y * tuning.dashSpeed);
    } else {
      const k = 1 - Math.exp(-tuning.acceleration * delta);
      this.velocity.x += (input.x * tuning.speed - this.velocity.x) * k;
      this.velocity.y += (input.y * tuning.speed - this.velocity.y) * k;
    }

    if (input.lengthSq() > 0.04) {
      this.facing.copy(input).normalize();
    }

    this.position.x += this.velocity.x * delta;
    this.position.z += this.velocity.y * delta;
    this.resolveCollisions(world, other);

    this.target = this.findTarget(world);
    this.animate(delta);
  }

  /** Hand the chef a new held item (or null) and rebuild its visual if needed. */
  setHeld(item: Item | null): void {
    this.held = item;
    this.syncHeld();
  }

  syncHeld(): void {
    const key = this.held ? itemVisualKey(this.held) : '';
    if (key === this.heldKey) return;
    this.heldKey = key;
    if (this.heldVisual) this.holdAnchor.remove(this.heldVisual);
    this.heldVisual = this.held ? this.visuals.build(this.held) : null;
    if (this.heldVisual) this.holdAnchor.add(this.heldVisual);
    this.squash = 0.25;
  }

  bump(amount = 0.3): void {
    this.squash = amount;
  }

  tile(): { x: number; z: number } {
    return worldToTile(this.position.x, this.position.z);
  }

  private resolveCollisions(world: CollisionWorld, other: Chef | null): void {
    for (let pass = 0; pass < 2; pass += 1) {
      const { x: tx, z: tz } = this.tile();
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const x = tx + dx;
          const z = tz + dz;
          if (!world.isSolid(x, z)) continue;
          const c = tileToWorld(x, z, tmpVec);
          const nx = THREE.MathUtils.clamp(this.position.x, c.x - 0.5, c.x + 0.5);
          const nz = THREE.MathUtils.clamp(this.position.z, c.z - 0.5, c.z + 0.5);
          const ox = this.position.x - nx;
          const oz = this.position.z - nz;
          const d2 = ox * ox + oz * oz;
          if (d2 >= CHEF_RADIUS * CHEF_RADIUS) continue;
          const d = Math.sqrt(d2) || 0.0001;
          const push = CHEF_RADIUS - d;
          this.position.x += (ox / d) * push;
          this.position.z += (oz / d) * push;
          if (Math.abs(ox) > Math.abs(oz)) this.velocity.x *= 0.2;
          else this.velocity.y *= 0.2;
        }
      }
    }
    if (other) {
      const ox = this.position.x - other.position.x;
      const oz = this.position.z - other.position.z;
      const d2 = ox * ox + oz * oz;
      const min = CHEF_RADIUS * 2;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.5;
        this.position.x += (ox / d) * push;
        this.position.z += (oz / d) * push;
      }
    }
  }

  private findTarget(world: CollisionWorld): Station | null {
    if (this.intent.work) {
      const board = this.findWorkTarget(world);
      if (board) return board;
    }
    const probe = worldToTile(this.position.x + this.facing.x * 0.9, this.position.z + this.facing.y * 0.9);
    const direct = world.stationAt(probe.x, probe.z);
    // Prefer a ready cook station even if the facing probe hits a neighbour first.
    const { x: tx, z: tz } = this.tile();
    let best: Station | null = direct;
    let bestScore = direct ? this.scoreStation(direct, 0.55) : 0.28;
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const s = world.stationAt(tx + dx, tz + dz);
        if (!s) continue;
        const c = tileToWorld(tx + dx, tz + dz, tmpVec);
        const vx = c.x - this.position.x;
        const vz = c.z - this.position.z;
        const len = Math.hypot(vx, vz);
        if (len > 1.55) continue;
        const facing = len > 0.001 ? (vx * this.facing.x + vz * this.facing.y) / len : 1;
        const score = this.scoreStation(s, facing - len * 0.08);
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
    }
    return best;
  }

  /** Holding Chop should never get caught on an adjacent finished/empty board. */
  private findWorkTarget(world: CollisionWorld): Station | null {
    const score = (station: Station | null): number => {
      if (!station?.canChop() || (station.def.owner !== this.id && station.def.owner !== 'shared')) return -Infinity;
      const position = tileToWorld(station.def.x, station.def.z, tmpVec);
      const dx = position.x - this.position.x;
      const dz = position.z - this.position.z;
      const distance = Math.hypot(dx, dz);
      const facing = distance > 0.001 ? (dx * this.facing.x + dz * this.facing.y) / distance : 1;
      return distance <= 1.55 && facing > 0.15 ? facing - distance * 0.1 : -Infinity;
    };
    // Keep a partly chopped ingredient selected until it finishes or leaves reach.
    if (score(this.target) > -Infinity) return this.target;
    const tile = this.tile();
    let best: Station | null = null;
    let bestScore = -Infinity;
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const station = world.stationAt(tile.x + dx, tile.z + dz);
        const candidate = score(station);
        if (candidate > bestScore) {
          bestScore = candidate;
          best = station;
        }
      }
    }
    return best;
  }

  /** Ready pans/pots pull targeting so plating on mobile is less fiddly. */
  private scoreStation(station: Station, base: number): number {
    const heat = station.heatState();
    if (heat === 'done') return base + 0.55;
    if (heat === 'warning') return base + 0.7;
    return base;
  }

  private animate(delta: number): void {
    const targetYaw = Math.atan2(this.facing.x, this.facing.y);
    let diff = targetYaw - this.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.yaw += diff * (1 - Math.exp(-16 * delta));
    this.pivot.rotation.y = this.yaw;
    const speed = this.velocity.length();
    const moving = speed > 0.4;
    const clip = moving ? (this.dashing ? 'Running_A' : 'Walking_A') : 'Idle_A';
    this.playAnimation(clip);
    this.actions.get(clip)?.setEffectiveTimeScale(moving ? Math.min(1.8, speed / 3.8) : 1);
    this.mixer.update(delta);
    this.squash = Math.max(0, this.squash - delta * 1.8);
    this.model.rotation.x = THREE.MathUtils.lerp(this.model.rotation.x, this.dashing ? 0.15 : 0, 1 - Math.exp(-10 * delta));
    this.pivot.position.y = Math.sin(this.squash * 20) * this.squash * 0.04;
    this.workPhase += delta * 15;
    if (this.held || this.working) this.poseArms();
    this.ring.rotation.z += delta * 0.6;
  }

  private playAnimation(name: string): void {
    if (name === this.activeClip) return;
    const next = this.actions.get(name);
    if (!next) return;
    const previous = this.actions.get(this.activeClip);
    next.reset().setEffectiveWeight(1).play();
    if (previous) previous.crossFadeTo(next, 0.15, false);
    this.activeClip = name;
  }

  /** Keep both hands around a plate; lift the right hand rhythmically when chopping. */
  private poseArms(): void {
    this.group.updateWorldMatrix(true, true);
    for (const arm of this.arms) {
      const chop = this.working && arm.side < 0 ? Math.abs(Math.sin(this.workPhase)) * 0.15 : 0;
      const elbow = this.pivot.localToWorld(new THREE.Vector3(arm.side * 0.3, 0.56, 0.12));
      const hand = this.pivot.localToWorld(new THREE.Vector3(arm.side * 0.16, 0.65 + chop, this.working ? 0.47 : 0.38));
      aimBone(arm.upper, arm.lower, elbow);
      aimBone(arm.lower, arm.hand, hand);
    }
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
  }

  stabilizeVisuals(): void {
    this.squash = 0;
    this.pivot.position.y = 0;
    this.model.rotation.set(0, 0, 0);
    this.mixer.update(0);
    if (this.held || this.working) this.poseArms();
  }
}

const tmpVec = new THREE.Vector3();

function aimBone(bone: THREE.Object3D, child: THREE.Object3D, target: THREE.Vector3): void {
  bone.updateWorldMatrix(true, true);
  const origin = bone.getWorldPosition(new THREE.Vector3());
  const from = child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
  const to = target.clone().sub(origin).normalize();
  const rotation = new THREE.Quaternion().setFromUnitVectors(from, to);
  const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(rotation);
  const parent = bone.parent?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
  bone.quaternion.copy(parent.invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}
