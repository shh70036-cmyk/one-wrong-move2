// =====================================================================
// PusherPiston — a pneumatic ram that knocks the player back (NOT an
// instakill: it shoves you, the fall is what gets you).
//
// config:
//   pos:    [x,y,z] mount point on the wall (centre of the ram face at rest)
//   dir:    'x' | '-x' | 'z' | '-z'  push direction
//   length: extension distance
//   face:   [w, h] ram face size
//   force:  knockback speed (m/s)
//   period, offset, timing { warn, strike, hold, release }
//
// Telegraph: face glow ramps, hiss, the ram twitches back before firing.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap, strikeTimeline } from "./Trap.js";
import { Collider } from "../physics.js";
import { M } from "../materials.js";
import { BRAND, PLAYER } from "../config.js";

const DIRS = { x: [1, 0], "-x": [-1, 0], z: [0, 1], "-z": [0, -1] };

export class PusherPiston extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { pos: [0, 1, 0], dir: "x", length: 2.6, face: [2.2, 1.6], force: 13, period: 3, offset: 0, ...config });
    c.timing = { warn: 0.5, strike: 0.14, hold: 0.35, release: 0.7, ...(config.timing || {}) };
    [this.dx, this.dz] = DIRS[c.dir] || DIRS.x;
    this.base = new THREE.Vector3().fromArray(c.pos);
    this.depth = 0.8;
    const [fw, fh] = c.face;

    this.glow = new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 0.5 });
    this.ram = new THREE.Group();
    this.ram.rotation.y = Math.atan2(this.dx, this.dz); // local +Z → dir
    this.group.add(this.ram);
    const body = new THREE.Mesh(new RoundedBoxGeometry(fw, fh, this.depth, 2, 0.08), M.hazard);
    body.castShadow = true;
    this.ram.add(body);
    const face = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.9, fh * 0.9, 0.06), this.glow);
    face.position.z = this.depth / 2 + 0.02;
    this.ram.add(face);
    this.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 10), M.metalBright);
    this.rod.rotation.x = Math.PI / 2;
    this.ram.add(this.rod);

    const alongX = this.dx !== 0;
    const half = alongX ? [this.depth / 2, fh / 2, fw / 2] : [fw / 2, fh / 2, this.depth / 2];
    this.half = half;
    this.col = this.addCollider(new Collider({ shape: "box", center: c.pos, half }));
    this.pushedThisCycle = false;
    this.p = new THREE.Vector3();
    this.update(0, 0, null);
    this.col.clearDelta();
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const s = strikeTimeline(t, c.period, c.offset, c.timing);
    let ext = s.ext * c.length;
    if (s.phase === "warn") ext = -0.15 * s.k; // wind-up twitch
    const x = this.base.x + this.dx * ext, z = this.base.z + this.dz * ext;
    this.p.set(x, this.base.y, z);
    this.ram.parent.position.set(0, 0, 0);
    this.ram.position.copy(this.p);
    this.rod.scale.y = Math.max(0.01, ext + 1.5);
    this.rod.position.z = -(ext + 1.5) / 2;
    this.col.moveTo(x, this.base.y, z, dt);
    const g = s.phase === "rest" ? 0 : s.phase === "warn" ? s.k : s.phase === "strike" ? 1 : 0.4;
    this.glow.emissiveIntensity = 0.4 + 3.6 * g;

    if (!ctx) return;
    const ch = this.phaseChange(s.phase);
    if (ch === "rest" || ch === "warn") this.pushedThisCycle = false;
    const dist = ctx.player.pos.distanceTo(this.p);
    if (ch === "warn" && dist < 30) ctx.audio.hiss(this.p, 0.5, 0.8);
    if (ch === "strike" && dist < 30) ctx.audio.push(this.p, 1);

    // knockback if the ram face hits the player while firing
    if (s.phase === "strike" && !this.pushedThisCycle) {
      const pl = ctx.player.pos, r = PLAYER.radius + 0.25;
      const hx = this.half[0] + r, hz = this.half[2] + r;
      if (Math.abs(pl.x - x) < hx && Math.abs(pl.z - z) < hz && pl.y < this.base.y + this.half[1] && pl.y + PLAYER.height > this.base.y - this.half[1]) {
        this.pushedThisCycle = true;
        ctx.player.knockback(this.dx * c.force, 5.5, this.dz * c.force);
        ctx.rig.addTrauma(0.45);
        ctx.audio.clank(this.p, 0.8);
      }
    }
  }
}
