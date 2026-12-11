// =====================================================================
// SpinningDrill — a drill bit that extends from a wall or the floor.
//
// config:
//   pos:    [x,y,z] mount point ON the wall/floor surface
//   dir:    [x,y,z] direction it extends (e.g. [1,0,0] from a left wall,
//           [0,1,0] up out of the floor)
//   length: max extension in metres
//   radius: bit radius
//   period, offset, timing: { warn, strike, hold, release } seconds
//   flush:  true for floor drills (flat housing you can walk over)
//
// Telegraph: tip + housing ring glow ramps up, bit rattles forward a bit
// and the spin-up grind plays before it shoots out.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap, strikeTimeline } from "./Trap.js";
import { OBBHitbox } from "../physics.js";
import { M } from "../materials.js";
import { BRAND } from "../config.js";

const Z = new THREE.Vector3(0, 0, 1);

export class SpinningDrill extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = {
      pos: [0, 1, 0], dir: [1, 0, 0], length: 3.5, radius: 0.32, period: 3, offset: 0, flush: false,
      timing: { warn: 0.55, strike: 0.16, hold: 0.6, release: 0.55 },
      ...config,
    });
    c.timing = { warn: 0.55, strike: 0.16, hold: 0.6, release: 0.55, ...(config.timing || {}) };
    this.dir = new THREE.Vector3().fromArray(c.dir).normalize();
    this.group.position.fromArray(c.pos);
    this.group.quaternion.setFromUnitVectors(Z, this.dir);
    const r = c.radius;

    // per-instance glow material for the telegraph
    this.glow = new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 0.6, roughness: 0.4 });

    // housing
    this.housingDepth = c.flush ? 0.05 : 0.35;
    const hs = r * (c.flush ? 2.3 : 3.4); // floor drills sit in rows: keep plates apart
    const housing = new THREE.Mesh(new RoundedBoxGeometry(hs, hs, this.housingDepth + 0.1, 2, 0.04), M.metalDark);
    housing.position.z = (this.housingDepth - 0.1) / 2;
    housing.castShadow = !c.flush;
    this.group.add(housing);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.25, 0.05, 8, 24), this.glow);
    ring.position.z = this.housingDepth + 0.01;
    this.group.add(ring);

    // bit: origin at the TIP, body extends backwards (-Z)
    this.bit = new THREE.Group();
    this.group.add(this.bit);
    const shaftLen = Math.max(0.3, c.length + 0.4 - 0.7);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, shaftLen, 12), M.hazard);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.7 - shaftLen / 2;
    shaft.castShadow = true;
    this.bit.add(shaft);
    const flutes = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.035, 6, 16), M.metalBright);
    for (let i = 0; i < Math.floor(shaftLen / 0.35); i++) {
      const f = flutes.clone();
      f.position.z = -0.75 - i * 0.35;
      f.rotation.y = 0.35;
      this.bit.add(f);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r, 0.7, 12), this.glow);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = -0.35;
    tip.castShadow = true;
    this.bit.add(tip);

    // hitbox follows the extended part only
    this.anchor = new THREE.Object3D();
    this.group.add(this.anchor);
    this.hitbox = this.addKiller(new OBBHitbox([r * 0.85, r * 0.85, 0.1]));

    this.ext = 0;
    this.spin = 0;
    this.tipWorld = new THREE.Vector3();
    this.update(0, 0, null);
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const s = strikeTimeline(t, c.period, c.offset, c.timing);
    const rest = this.housingDepth + 0.02;
    let ext = rest + s.ext * c.length;
    let shake = 0;
    if (s.phase === "warn") {
      ext += 0.12 * s.k;               // creeps forward…
      shake = 0.02 * s.k;              // …and rattles
    }
    this.ext = ext;
    this.bit.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, ext);
    const spinRate = s.phase === "rest" ? 2 : s.phase === "warn" ? 8 + 20 * s.k : 30;
    this.spin += spinRate * dt;
    this.bit.rotation.z = this.spin;

    const warnGlow = s.phase === "warn" ? s.k : s.phase === "rest" ? 0 : 1;
    this.glow.emissiveIntensity = 0.5 + 3.5 * warnGlow;

    // hitbox from housing face to tip
    const live = Math.max(0, ext - this.housingDepth);
    this.hitbox.enabled = live > 0.12;
    this.hitbox.half.z = Math.max(0.01, live / 2);
    this.anchor.position.z = this.housingDepth + live / 2;
    this.hitbox.syncFrom(this.anchor);

    if (!ctx) return;
    const ch = this.phaseChange(s.phase);
    this.tipWorld.copy(this.dir).multiplyScalar(ext).add(this.group.position);
    const dist = ctx.player.pos.distanceTo(this.tipWorld);
    if (dist < 35) {
      if (ch === "warn") ctx.audio.drill(this.tipWorld, 0.9);
      if (ch === "hold") {
        ctx.audio.clank(this.tipWorld, 0.5);
        ctx.particles.burst(this.tipWorld, { count: 14, color: 0xffd0ff, speed: 5, life: 0.4 });
        if (dist < 5) ctx.rig.addTrauma(0.15);
      }
    }
  }
}
