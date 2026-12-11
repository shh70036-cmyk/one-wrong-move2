// =====================================================================
// levelLoader.js — turns a level DATA object into meshes, colliders,
// traps, checkpoints and decor.
//
// Level data format (see src/levels/testRoom.js):
// {
//   id, name, stage, subtitle,
//   mood:   { background, fog:[near,far], sky, ground, key, keyIntensity, fill },
//   spawn:  { pos:[x,y,z], yaw },
//   killY,
//   platforms: [{ pos:[cx,cy,cz], size:[w,h,d], type:'safe'|'metal'|'hazard', dangerEdges }],
//   decals:    [{ type:'hazard', pos, size }],
//   traps:     [{ type:'SwingingHammer', ...config }],
//   checkpoints: [{ pos, yaw, side }],
//   goal:      { pos, width, height },
//   decor:     [{ type:'gear'|'pipe'|..., ...config }],
// }
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { World, Collider } from "./physics.js";
import { M, safeTopMaterial, neonFloorMaterial } from "./materials.js";
import { Checkpoint, CommitGate, DeployGate } from "./checkpoint.js";
import { CoinManager } from "./coins.js";
import { DECOR } from "./decor.js";
import { SwingingHammer } from "./traps/SwingingHammer.js";
import { MovingPlatform } from "./traps/MovingPlatform.js";
import { SpinningDrill } from "./traps/SpinningDrill.js";
import { HydraulicPress } from "./traps/HydraulicPress.js";
import { SawBlade } from "./traps/SawBlade.js";
import { CrusherWalls } from "./traps/CrusherWalls.js";
import { LaserGrid } from "./traps/LaserGrid.js";
import { FlameJet } from "./traps/FlameJet.js";
import { FallingCrate } from "./traps/FallingCrate.js";
import { ConveyorBelt } from "./traps/ConveyorBelt.js";
import { CollapsingPlatform } from "./traps/CollapsingPlatform.js";
import { PusherPiston } from "./traps/PusherPiston.js";
import { RisingHazard } from "./traps/RisingHazard.js";
import { DissolvingFloor } from "./traps/DissolvingFloor.js";

/** Registry: trap type name → class. New traps register here. */
export const TRAP_TYPES = {
  SwingingHammer, MovingPlatform, SpinningDrill, HydraulicPress, SawBlade, CrusherWalls,
  LaserGrid, FlameJet, FallingCrate, ConveyorBelt, CollapsingPlatform, PusherPiston,
  RisingHazard, DissolvingFloor,
};

export class Level {
  constructor(def) {
    this.def = def;
    this.group = new THREE.Group();
    this.group.name = `level:${def.id}`;
    this.world = new World();
    this.world.killY = def.killY ?? -25;
    this.traps = [];
    this.checkpoints = [];
    this.animators = [];
    this.coins = null;
    this.goal = null;
    this.events = []; // {type:'checkpoint', cp} | {type:'goal'} consumed by main
    this.build();
  }

  build() {
    const d = this.def;
    for (const p of d.platforms || []) this.addPlatform(p);
    for (const dc of d.decals || []) this.addDecal(dc);
    for (const t of d.traps || []) {
      const Cls = TRAP_TYPES[t.type];
      if (!Cls) {
        console.warn(`Unknown trap type "${t.type}" — skipped`);
        continue;
      }
      this.traps.push(new Cls(this, t));
    }
    (d.checkpoints || []).forEach((c, i) => this.checkpoints.push(new Checkpoint(this, c, i)));
    if (d.goal) this.goal = d.goal.type === "deploy" ? new DeployGate(this, d.goal) : new CommitGate(this, d.goal);
    for (const dec of d.decor || []) {
      const fn = DECOR[dec.type];
      if (!fn) continue;
      const anim = fn(this, dec);
      if (anim) this.animators.push(anim);
    }
    this.coins = new CoinManager(this);
    this.group.traverse((o) => {
      if (o.isMesh && o.castShadow === false && !o.material?.isMeshBasicMaterial) o.receiveShadow = true;
    });
  }

  addPlatform(p) {
    const [w, h, dd] = p.size;
    // `at` = [x, top, z] (top surface height) is the friendlier way to place floors
    if (p.at) p = { ...p, pos: [p.at[0], p.at[1] - h / 2, p.at[2]] };
    const type = p.type || "safe";
    let mat;
    if (type === "safe") {
      const top = safeTopMaterial(w / 2, dd / 2);
      mat = [M.platformSide, M.platformSide, top, M.platformSide, M.platformSide, M.platformSide];
    } else if (type === "neon") {
      const top = neonFloorMaterial(w, dd, this.def.mood?.neon ?? 0x4f5cff);
      mat = [M.platformSide, M.platformSide, top, M.platformSide, M.platformSide, M.platformSide];
    } else if (type === "hazard") mat = M.hazard;
    else mat = M.metalDark;

    const r = Math.min(0.08, w * 0.2, h * 0.2, dd * 0.2);
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, dd, 1, r), mat);
    mesh.position.fromArray(p.pos);
    mesh.castShadow = type !== "metal" || h < 10;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.world.addCollider(new Collider({ shape: "box", center: p.pos, half: [w / 2, h / 2, dd / 2], surface: type }));

    // DANGER language: glowing magenta edge strips where you can fall off
    if (p.dangerEdges) {
      const [x, y, z] = p.pos;
      const top = y + h / 2;
      const alongZ = dd >= w;
      const len = alongZ ? dd : w;
      const geo = alongZ ? new THREE.BoxGeometry(0.08, 0.06, len * 0.98) : new THREE.BoxGeometry(len * 0.98, 0.06, 0.08);
      for (const s of [-1, 1]) {
        const strip = new THREE.Mesh(geo, M.dangerGlow);
        if (alongZ) strip.position.set(x + s * (w / 2 - 0.02), top - 0.02, z);
        else strip.position.set(x, top - 0.02, z + s * (dd / 2 - 0.02));
        this.group.add(strip);
      }
    }
    return mesh;
  }

  /** Flat hazard-stripe floor marking (visual only). */
  addDecal(dc) {
    const [w, , d] = dc.size;
    const tex = M.textures.hazard.clone();
    tex.repeat.set(w / 2, d / 2);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.fromArray(dc.pos);
    mesh.position.y += 0.01;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  // ----------------------- events from triggers -----------------------
  onCheckpoint(cp) {
    this.events.push({ type: "checkpoint", cp });
  }

  onGoal() {
    this.events.push({ type: "goal" });
  }

  /** Physics-rate update (deterministic traps + moving colliders). */
  update(t, dt, ctx) {
    for (const trap of this.traps) trap.update(t, dt, ctx);
    if (this.goal && this.goal.update) this.goal.update(t, dt, ctx);
  }

  /** Render-rate visual animation (decor, checkpoint glow…). */
  animate(t, dt) {
    for (const a of this.animators) a(t, dt);
    for (const c of this.checkpoints) c.animate(t, dt);
    if (this.coins) this.coins.animate(t, dt);
    if (this.goal) this.goal.animate(t, dt);
  }

  /**
   * Player respawned: reset stateful traps (collapsing floors, flood…).
   * ctx = { player, time, cpIndex }
   */
  onRespawn(ctx) {
    for (const t of this.traps) t.onRespawn(ctx);
    if (this.coins) this.coins.onRespawn();
    if (this.goal && this.goal.reset) this.goal.reset();
  }

  /** The rising flood, if this level has one (for the HUD gauge). */
  get flood() {
    return this.traps.find((t) => t instanceof RisingHazard) || null;
  }

  resetCheckpoints() {
    for (const c of this.checkpoints) {
      c.active = false;
      c.ringMat.color.set(0x1a2380);
      c.light.intensity = 0;
    }
    if (this.coins) this.coins.resetAll();
    for (const tr of this.world.triggers) tr.inside = false;
  }

  /** Stop positional sound loops (pause / quit / level change). */
  stopSounds() {
    for (const t of this.traps) t.dispose();
  }

  dispose() {
    this.stopSounds();
    if (this.coins) this.coins.dispose();
    this.group.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => !m.userData.shared && m.dispose());
    });
    this.group.removeFromParent();
    this.world.clear();
  }
}
