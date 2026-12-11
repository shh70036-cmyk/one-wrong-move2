// =====================================================================
// checkpoint.js — Checkpoint pillars and the end-of-level COMMIT gate.
// Checkpoints: glowing PRIMARY-blue pillars topped with the Start Coding
// Club logo. The COMMIT gate: big branded doorway that ends the level.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trigger, Collider } from "./physics.js";
import { M, logoTexture, labelTexture } from "./materials.js";
import { BRAND } from "./config.js";

let _iconTex = null;
function iconTexture() {
  if (!_iconTex) _iconTex = logoTexture("icon");
  return _iconTex;
}

export class Checkpoint {
  /**
   * def: { pos:[x,y,z] respawn point on the floor, yaw, side: pillar x-offset,
   *        trigger: [hx,hy,hz] half size (default spans a 6 m wide path) }
   */
  constructor(level, def, index) {
    this.level = level;
    this.index = index;
    this.def = def;
    this.active = false;
    this.spawn = new THREE.Vector3().fromArray(def.pos);
    this.yaw = def.yaw || 0;
    this.group = new THREE.Group();
    level.group.add(this.group);

    // pillar placement: `offset: [dx, dz]` or legacy `side` (x offset)
    const off = def.offset || [def.side ?? 2.6, 0];
    const base = new THREE.Vector3(this.spawn.x + off[0], this.spawn.y, this.spawn.z + off[1]);
    this.pillarPos = base.clone();

    // own materials so this checkpoint can light up independently
    this.ringMat = M.primaryDim.clone();
    this.ringMat.userData.shared = false;

    // pillar body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.6, 16), M.metalDark);
    body.position.copy(base).y += 1.3;
    body.castShadow = true;
    this.group.add(body);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.25, 20), M.metalMid);
    foot.position.copy(base).y += 0.125;
    this.group.add(foot);
    // glowing rings
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 28), this.ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(base).y += 0.6 + i * 0.55;
      this.group.add(ring);
    }
    // top dish
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.4, 0.2, 24), M.metalMid);
    dish.position.copy(base).y += 2.7;
    this.group.add(dish);
    // logo on top (rotating, double-sided)
    const logoMat = new THREE.MeshBasicMaterial({ map: iconTexture(), transparent: true, side: THREE.DoubleSide, toneMapped: false });
    this.logo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.18), logoMat);
    this.logo.position.copy(base).y += 3.55;
    this.group.add(this.logo);

    // floor ring marking the respawn spot
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 40), this.ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.copy(this.spawn).y += 0.02;
    this.group.add(floorRing);

    // light (off until activated)
    this.light = new THREE.PointLight(BRAND.primary, 0, 9, 2);
    this.light.position.copy(base).y += 3;
    this.group.add(this.light);

    // pillar is solid
    level.world.addCollider(new Collider({ shape: "cyl", center: [base.x, base.y + 1.4, base.z], radius: 0.45, halfHeight: 1.4 }));

    const th = def.trigger || [3.2, 1.6, 0.8];
    this.trigger = level.world.addTrigger(
      new Trigger([this.spawn.x, this.spawn.y + th[1], this.spawn.z], th, () => level.onCheckpoint(this)),
    );
    this.pulse = 0;
  }

  activate() {
    this.active = true;
    this.pulse = 1;
    this.ringMat.color.set(BRAND.primary);
    this.light.intensity = 25;
  }

  animate(t, dt) {
    this.logo.rotation.y = t * 1.2;
    this.logo.position.y = this.pillarPos.y + 3.55 + Math.sin(t * 2 + this.index) * 0.08;
    this.pulse = Math.max(0, this.pulse - dt * 1.5);
    const base = this.active ? 2.4 : 0.45 + Math.sin(t * 3 + this.index) * 0.15;
    this.ringMat.emissiveIntensity = base + this.pulse * 6;
  }
}

export class CommitGate {
  /** def: { pos:[x,y,z] floor centre of the doorway, width, height, yaw } */
  constructor(level, def) {
    this.level = level;
    const w = def.width || 6, h = def.height || 5;
    const g = (this.group = new THREE.Group());
    g.position.fromArray(def.pos);
    g.rotation.y = def.yaw || 0;
    level.group.add(g);

    const pillarGeo = new RoundedBoxGeometry(1, h, 1, 2, 0.1);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, M.violetMetal);
      p.position.set(s * (w / 2 + 0.5), h / 2, 0);
      p.castShadow = true;
      g.add(p);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, h * 0.9, 1.04), M.primaryGlow);
      strip.position.set(s * (w / 2 + 0.06), h / 2, 0);
      g.add(strip);
      level.world.addCollider(new Collider({
        shape: "box",
        center: [def.pos[0] + s * (w / 2 + 0.5), def.pos[1] + h / 2, def.pos[2]],
        half: [0.5, h / 2, 0.5],
      }));
    }
    // top beam with "COMMIT" label
    const beam = new THREE.Mesh(new RoundedBoxGeometry(w + 2.4, 1.4, 1.2, 2, 0.12), M.metalDark);
    beam.position.y = h + 0.7;
    g.add(beam);
    const label = new THREE.MeshBasicMaterial({ map: labelTexture("git push // COMMIT", { color: "#ffffff" }), transparent: true, toneMapped: false });
    for (const s of [-1, 1]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.6, (w + 1.6) / 4), label);
      plane.position.set(0, h + 0.7, s * 0.62);
      if (s < 0) plane.rotation.y = Math.PI;
      g.add(plane);
    }
    // logo crest above
    const crest = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.36),
      new THREE.MeshBasicMaterial({ map: iconTexture(), transparent: true, side: THREE.DoubleSide, toneMapped: false }),
    );
    crest.position.y = h + 2.8;
    g.add(crest);
    this.crest = crest;

    // shimmering commit field in the doorway
    this.fieldMat = new THREE.MeshBasicMaterial({
      color: BRAND.primary, transparent: true, opacity: 0.25, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const field = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.fieldMat);
    field.position.y = h / 2;
    g.add(field);

    const light = new THREE.PointLight(BRAND.primary, 30, 14, 2);
    light.position.set(0, h * 0.6, 1.5);
    g.add(light);

    level.world.addTrigger(new Trigger([def.pos[0], def.pos[1] + h / 2, def.pos[2]], [w / 2, h / 2, 0.6], () => level.onGoal()));
  }

  animate(t) {
    this.fieldMat.opacity = 0.18 + Math.sin(t * 4) * 0.07;
    this.crest.rotation.y = Math.sin(t * 0.8) * 0.35;
  }
}

/**
 * DeployGate — the huge final "production" gate (Level 6).
 * Two massive doors carry the Start Coding Club logo across both halves;
 * they grind open in brand colours when you get close, revealing a
 * blinding PRIMARY-blue deploy field. Walking through it ends the game.
 * def: { pos:[x,y,z] floor centre, width, height, openDistance }
 */
export class DeployGate {
  constructor(level, def) {
    this.level = level;
    const w = (this.w = def.width || 10), h = (this.h = def.height || 9);
    this.openDist = def.openDistance || 16;
    this.pos = new THREE.Vector3().fromArray(def.pos);
    const g = (this.group = new THREE.Group());
    g.position.copy(this.pos);
    level.group.add(g);

    // frame
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new RoundedBoxGeometry(1.6, h + 1.6, 2.2, 2, 0.15), M.violetMetal);
      p.position.set(s * (w / 2 + 0.8), (h + 1.6) / 2, 0);
      p.castShadow = true;
      g.add(p);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, h * 0.95, 2.3), M.primaryGlow);
      strip.position.set(s * (w / 2 + 0.05), h / 2, 0);
      g.add(strip);
      level.world.addCollider(new Collider({
        shape: "box", center: [this.pos.x + s * (w / 2 + 0.8), this.pos.y + (h + 1.6) / 2, this.pos.z], half: [0.8, (h + 1.6) / 2, 1.1],
      }));
    }
    const lintel = new THREE.Mesh(new RoundedBoxGeometry(w + 3.2, 1.8, 2.4, 2, 0.15), M.metalDark);
    lintel.position.y = h + 0.9;
    g.add(lintel);
    const label = new THREE.MeshBasicMaterial({ map: labelTexture("git push origin production", { color: "#ffffff" }), transparent: true, toneMapped: false });
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.6, (w + 2.6) / 4 * 0.6), label);
    lp.position.set(0, h + 0.9, 1.22);
    g.add(lp);
    const crest = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4),
      new THREE.MeshBasicMaterial({ map: iconTexture(), transparent: true, side: THREE.DoubleSide, toneMapped: false }),
    );
    crest.position.y = h + 4.2;
    g.add(crest);
    this.crest = crest;

    // doors: one logo texture split across both halves
    const tex = logoTexture("dark");
    this.doors = [];
    for (const s of [-1, 1]) {
      const t = tex.clone();
      t.repeat.set(0.5, 1);
      t.offset.set(s < 0 ? 0 : 0.5, 0);
      t.needsUpdate = true;
      const face = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.3 });
      const door = new THREE.Mesh(new THREE.BoxGeometry(w / 2, h, 0.5), M.violetMetal);
      door.castShadow = true;
      g.add(door);
      // logo half (undistorted: whole logo spans both doors at 3.2:1)
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(w / 2, w / 3.2), face);
      panel.position.set(0, h * 0.08, 0.26);
      door.add(panel);
      // glowing seam + hazard kick plate
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.55), M.primaryGlow);
      seam.position.x = -s * (w / 4 - 0.05);
      door.add(seam);
      const kick = new THREE.Mesh(new THREE.BoxGeometry(w / 2, 0.8, 0.56), M.hazard);
      kick.position.y = -h / 2 + 0.4;
      door.add(kick);
      const col = new Collider({ shape: "box", center: [0, 0, 0], half: [w / 4, h / 2, 0.25] });
      level.world.addCollider(col);
      this.doors.push({ s, door, col });
    }
    // deploy field behind the doors
    this.fieldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(BRAND.primary).multiplyScalar(3), transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const field = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.fieldMat);
    field.position.set(0, h / 2, -0.6);
    g.add(field);
    this.light = new THREE.PointLight(BRAND.primary, 0, 30, 2);
    this.light.position.set(0, h * 0.5, 2);
    g.add(this.light);

    this.open = 0;       // 0 closed → 1 fully open
    this.opening = false;
    level.world.addTrigger(new Trigger([this.pos.x, this.pos.y + h / 2, this.pos.z - 1.2], [w / 2, h / 2, 0.6], () => level.onGoal()));
    this.place(0);
  }

  place(dt) {
    for (const d of this.doors) {
      const x = d.s * (this.w / 4 + this.open * (this.w / 2 + 0.2));
      d.door.position.set(x, this.h / 2, 0);
      d.col.moveTo(this.pos.x + x, this.pos.y + this.h / 2, this.pos.z, dt);
    }
  }

  /** Physics-rate: opens when the player gets close. */
  update(t, dt, ctx) {
    if (ctx && !this.opening && ctx.player.pos.distanceTo(this.pos) < this.openDist) {
      this.opening = true;
      ctx.audio.hiss(this.pos, 2.2, 1);
      ctx.audio.slam(this.pos, 0.8);
      ctx.rig.addTrauma(0.3);
      for (const c of [BRAND.primary, BRAND.accent, BRAND.secondary]) {
        ctx.particles.burst({ x: this.pos.x, y: this.pos.y + this.h, z: this.pos.z + 1 }, { count: 50, color: c, intensity: 4, speed: 9, gravity: 6, life: 1.4 });
      }
    }
    if (this.opening && this.open < 1) {
      this.open = Math.min(1, this.open + dt / 2.2);
      if (this.open >= 1 && ctx) ctx.audio.clank(this.pos, 1.3);
    }
    this.place(dt);
    this.fieldMat.opacity = 0.15 + 0.6 * this.open;
    this.light.intensity = 60 * this.open;
  }

  /** Back to closed (restart / respawn before reaching it). */
  reset() {
    this.open = 0;
    this.opening = false;
    this.place(0);
  }

  animate(t) {
    this.crest.rotation.y = t * 0.6;
    this.fieldMat.opacity = (0.15 + 0.6 * this.open) * (0.85 + 0.15 * Math.sin(t * 6));
  }
}
