// =====================================================================
// FallingCrate — a heavy crate drops from the dark above.
//
// config:
//   pos:    [x, floorTop, z] landing spot
//   size:   crate edge length
//   height: drop height above the floor
//   period, offset, warn (s), fall (s), rest (s), rise (s)
//
// Telegraph: a glowing target "shadow" decal on the floor grows and
// brightens for `warn` seconds (with a cable-release ratchet) before the
// drop. Only the falling crate is lethal; once landed it's solid for a
// moment, then it's winched back up.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap, cycle } from "./Trap.js";
import { OBBHitbox, Collider } from "../physics.js";
import { M } from "../materials.js";
import { BRAND } from "../config.js";

export class FallingCrate extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { pos: [0, 0, 0], size: 1.8, height: 11, period: 4, offset: 0, warn: 1.0, fall: 0.42, rest: 0.8, rise: 1.0, cable: 20, ...config });
    this.floorY = c.pos[1];
    this.x = c.pos[0];
    this.z = c.pos[2];
    const s = c.size;

    this.crate = new THREE.Group();
    this.group.add(this.crate);
    const box = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.08), M.hazard);
    box.castShadow = true;
    this.crate.add(box);
    const bandGeo = new THREE.BoxGeometry(s * 1.03, s * 0.12, s * 1.03);
    for (const y of [-0.3, 0.3]) {
      const band = new THREE.Mesh(bandGeo, M.metalDark);
      band.position.y = y * s;
      this.crate.add(band);
    }
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(s * 1.01, 0.06, s * 1.01), M.dangerGlow);
    bottom.position.y = -s / 2 - 0.02;
    this.crate.add(bottom);
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), M.metalMid);
    this.group.add(this.cable);

    // target decal (the telegraph)
    this.decalMat = new THREE.MeshBasicMaterial({ color: BRAND.accent, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    this.decal = new THREE.Mesh(new THREE.RingGeometry(s * 0.35, s * 0.62, 4, 1), this.decalMat);
    this.decal.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    this.decal.position.set(this.x, this.floorY + 0.02, this.z);
    this.group.add(this.decal);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(s, s), this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(this.x, this.floorY + 0.015, this.z);
    this.group.add(shadow);

    this.hitbox = this.addKiller(new OBBHitbox([s / 2 * 0.95, s / 2, s / 2 * 0.95]));
    this.col = this.addCollider(new Collider({ shape: "box", center: [this.x, this.floorY + s / 2, this.z], half: [s / 2, s / 2, s / 2] }));
    this.pos = new THREE.Vector3();
    this.update(0, 0, null);
    this.col.clearDelta();
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const s = cycle(t, c.period, c.offset) * c.period;
    const top = this.floorY + c.height;
    const ground = this.floorY + c.size / 2;
    const tWarnStart = c.period - c.warn - c.fall - c.rest - c.rise; // rest-up before this
    let y = top, phase = "up", warnK = 0;
    if (s >= tWarnStart && s < tWarnStart + c.warn) {
      phase = "warn";
      warnK = (s - tWarnStart) / c.warn;
      y = top + Math.sin(t * 60) * 0.03 * warnK;
    } else if (s >= tWarnStart + c.warn && s < tWarnStart + c.warn + c.fall) {
      phase = "fall";
      const k = (s - tWarnStart - c.warn) / c.fall;
      y = top + (ground - top) * k * k;
      warnK = 1;
    } else if (s >= tWarnStart + c.warn + c.fall && s < tWarnStart + c.warn + c.fall + c.rest) {
      phase = "landed";
      y = ground;
      warnK = 0.6;
    } else if (s >= tWarnStart + c.warn + c.fall + c.rest) {
      phase = "rise";
      const k = (s - tWarnStart - c.warn - c.fall - c.rest) / c.rise;
      y = ground + (top - ground) * (k * k * (3 - 2 * k));
    }
    this.crate.position.set(this.x, y, this.z);
    const cableTop = top + c.size / 2 + c.cable;
    this.cable.scale.y = Math.max(0.01, cableTop - (y + c.size / 2));
    this.cable.position.set(this.x, (cableTop + y + c.size / 2) / 2, this.z);
    this.decalMat.opacity = phase === "warn" ? 0.25 + 0.75 * warnK : phase === "fall" ? 1 : 0;
    this.decal.scale.setScalar(phase === "warn" ? 0.6 + 0.4 * warnK : 1);
    const height01 = Math.min(1, Math.max(0, (y - ground) / c.height));
    this.shadowMat.opacity = phase === "up" ? 0 : 0.55 * (1 - height01 * 0.7);

    this.hitbox.enabled = phase === "fall";
    this.hitbox.syncFrom(this.crate);
    this.col.enabled = phase === "landed";
    this.col.moveTo(this.x, ground, this.z, dt);
    this.col.clearDelta();

    if (!ctx) return;
    const ch = this.phaseChange(phase);
    this.pos.set(this.x, this.floorY + 0.5, this.z);
    const dist = ctx.player.pos.distanceTo(this.pos);
    if (dist > 40) return;
    if (ch === "warn") ctx.audio.ratchet(this.pos, 5, 0.8);
    if (ch === "landed") {
      ctx.audio.slam(this.pos, 0.9);
      ctx.particles.burst(this.pos, { count: 24, color: 0xffc0ff, speed: 6, life: 0.5, spread: 0.9 });
      if (dist < 9) ctx.rig.addTrauma(0.4 * (1 - dist / 9));
    }
  }
}
