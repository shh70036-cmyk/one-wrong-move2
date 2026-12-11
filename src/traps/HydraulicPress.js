// =====================================================================
// HydraulicPress — slams down from the ceiling on a rhythm.
//
// config:
//   pos:    [x, floorTop, z] the floor point under the press
//   size:   [w, d] head footprint
//   height: head bottom height above the floor when raised
//   period, offset, timing: { warn, strike, hold, release } seconds
//
// Telegraph: a hazard-striped zone on the floor, the glow under the head
// ramps up, hydraulic hiss, and the head dips + shudders before slamming.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap, strikeTimeline } from "./Trap.js";
import { OBBHitbox } from "../physics.js";
import { M } from "../materials.js";
import { BRAND } from "../config.js";

export class HydraulicPress extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { pos: [0, 0, 0], size: [3.6, 2.6], height: 4.2, period: 3, offset: 0, ...config });
    c.timing = { warn: 0.65, strike: 0.13, hold: 0.45, release: 0.9, ...(config.timing || {}) };
    const [w, d] = c.size;
    this.headH = 1.1;
    this.floorY = c.pos[1];
    this.group.position.set(c.pos[0], 0, c.pos[2]);

    this.glow = new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 0.5 });

    // ceiling housing + guide columns
    const topY = this.floorY + c.height + this.headH + 1.6;
    const housing = new THREE.Mesh(new RoundedBoxGeometry(w * 0.7, 1.6, d * 0.7, 2, 0.1), M.metalDark);
    housing.position.y = topY + 0.8;
    this.group.add(housing);
    this.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1, 14), M.metalBright);
    this.group.add(this.rod);
    this.topY = topY;

    // head
    this.head = new THREE.Group();
    this.group.add(this.head);
    const body = new THREE.Mesh(new RoundedBoxGeometry(w, this.headH, d, 2, 0.1), M.hazard);
    body.castShadow = true;
    this.head.add(body);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.12, d * 1.02), this.glow);
    plate.position.y = -this.headH / 2 - 0.02;
    this.head.add(plate);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(w * 0.5, 0.3, d * 0.5, 2, 0.06), M.metalMid);
    cap.position.y = this.headH / 2 + 0.15;
    this.head.add(cap);

    // floor warning zone
    const tex = M.textures.hazard.clone();
    tex.repeat.set(w / 1.5, d / 1.5);
    tex.needsUpdate = true;
    this.zoneMat = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.15, transparent: true, opacity: 0.85,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.zoneMat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.y = this.floorY + 0.012;
    this.group.add(zone);

    this.hitbox = this.addKiller(new OBBHitbox([w / 2 * 0.94, this.headH / 2, d / 2 * 0.94]));
    this.headWorld = new THREE.Vector3();
    this.update(0, 0, null);
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const s = strikeTimeline(t, c.period, c.offset, c.timing);
    let lift = (1 - s.ext) * c.height;
    let jx = 0, jz = 0;
    if (s.phase === "warn") {
      lift -= 0.25 * s.k;                       // dips…
      jx = (Math.random() - 0.5) * 0.04 * s.k;  // …and shudders
      jz = (Math.random() - 0.5) * 0.04 * s.k;
    }
    const headY = this.floorY + this.headH / 2 + lift;
    this.head.position.set(jx, headY, jz);
    // rod spans housing → head
    const rodTop = this.topY, rodBot = headY + this.headH / 2;
    this.rod.scale.y = Math.max(0.01, rodTop - rodBot);
    this.rod.position.y = (rodTop + rodBot) / 2;

    const g = s.phase === "rest" ? 0 : s.phase === "warn" ? s.k : 1;
    this.glow.emissiveIntensity = 0.4 + 3.6 * g;
    this.zoneMat.emissiveIntensity = 0.12 + 0.9 * g;
    this.hitbox.syncFrom(this.head);

    if (!ctx) return;
    const ch = this.phaseChange(s.phase);
    this.head.getWorldPosition(this.headWorld);
    const dist = ctx.player.pos.distanceTo(this.headWorld);
    if (dist > 40) return;
    if (ch === "warn") ctx.audio.hiss(this.headWorld, 0.6, 0.9);
    if (ch === "hold") {
      ctx.audio.slam(this.headWorld, 1);
      const [w, d] = c.size;
      const y = this.floorY + 0.1;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.particles.burst(
          { x: this.group.position.x + (sx * w) / 2, y, z: this.group.position.z + (sz * d) / 2 },
          { count: 10, color: 0xffc8ff, speed: 6, life: 0.5, spread: 0.8, dir: [sx * 0.5, 0.6, sz * 0.5] },
        );
      }
      // steam puff
      ctx.particles.burst({ x: this.headWorld.x, y: this.topY, z: this.headWorld.z }, { count: 18, color: 0x8890b0, intensity: 0.8, speed: 2, gravity: -2, life: 1.2 });
      if (dist < 12) ctx.rig.addTrauma(0.45 * (1 - dist / 12));
    }
    if (ch === "release") ctx.audio.hiss(this.headWorld, 0.9, 0.5);
  }
}
