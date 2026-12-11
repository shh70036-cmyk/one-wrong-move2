// =====================================================================
// CrusherWalls — two walls slide together across the path.
//
// config:
//   pos:    [x, floorTop, z] centre of the crush zone
//   gap:    open distance between wall faces
//   depth:  wall length along the path (z)
//   height: wall height
//   period, offset, timing { warn, strike, hold, release }
//
// Walls are SOLID moving colliders (they shove you); you only die if
// you're between them when the gap closes. Telegraph: face strips glow,
// a ratchet clatter, the walls twitch inward before slamming.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap, strikeTimeline } from "./Trap.js";
import { Collider } from "../physics.js";
import { M } from "../materials.js";
import { BRAND, PLAYER } from "../config.js";

export class CrusherWalls extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { pos: [0, 0, 0], gap: 6, depth: 2, height: 3.6, period: 3.4, offset: 0, ...config });
    c.timing = { warn: 0.6, strike: 0.22, hold: 0.35, release: 0.8, ...(config.timing || {}) };
    this.cx = c.pos[0];
    this.floorY = c.pos[1];
    this.cz = c.pos[2];
    this.thick = 1;

    this.glow = new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 0.5 });
    this.walls = [];
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(this.thick, c.height, c.depth, 2, 0.08), M.hazard);
      body.castShadow = true;
      g.add(body);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.06, c.height * 0.9, c.depth * 0.9), this.glow);
      face.position.x = -side * (this.thick / 2 + 0.02);
      g.add(face);
      // guide rail behind the wall
      const rail = new THREE.Mesh(new THREE.BoxGeometry(c.gap / 2 + 1.5, 0.2, 0.2), M.metalDark);
      rail.position.set(side * (c.gap / 4 + 0.8), c.height / 2 - 0.3, 0);
      g.add(rail);
      this.group.add(g);
      const col = this.addCollider(new Collider({ shape: "box", center: [0, 0, 0], half: [this.thick / 2, c.height / 2, c.depth / 2] }));
      this.walls.push({ side, g, col });
    }

    // custom killer: crushed if the gap is closing while you're inside it
    const self = this;
    this.addKiller({
      enabled: true,
      hitsCapsule(cap) {
        if (self.currentGap > PLAYER.radius * 2 + 0.15) return false;
        const p = cap.samples[1];
        return Math.abs(p.z - self.cz) < c.depth / 2 + PLAYER.radius * 0.5
          && Math.abs(p.x - self.cx) < self.currentGap / 2 + PLAYER.radius
          && p.y > self.floorY - 0.5 && p.y < self.floorY + c.height + 1;
      },
    });
    this.currentGap = c.gap;
    this.update(0, 0, null);
    for (const w of this.walls) w.col.clearDelta();
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const s = strikeTimeline(t, c.period, c.offset, c.timing);
    let close = s.ext;
    if (s.phase === "warn") close = 0.04 * s.k + Math.sin(t * 60) * 0.01 * s.k;
    this.currentGap = Math.max(0, c.gap * (1 - close));
    const y = this.floorY + c.height / 2;
    for (const w of this.walls) {
      const x = this.cx + w.side * (this.currentGap / 2 + this.thick / 2);
      w.g.position.set(x, y, this.cz);
      w.col.moveTo(x, y, this.cz, dt);
    }
    const g = s.phase === "rest" ? 0 : s.phase === "warn" ? s.k : 1;
    this.glow.emissiveIntensity = 0.4 + 3.6 * g;

    if (!ctx) return;
    const ch = this.phaseChange(s.phase);
    const pos = { x: this.cx, y: y, z: this.cz };
    const dist = Math.hypot(ctx.player.pos.x - this.cx, ctx.player.pos.z - this.cz);
    if (dist > 40) return;
    if (ch === "warn") ctx.audio.ratchet(pos, 6, 0.9);
    if (ch === "hold") {
      ctx.audio.slam(pos, 1.1);
      ctx.particles.burst(pos, { count: 26, color: 0xffc0ff, speed: 7, life: 0.5 });
      if (dist < 10) ctx.rig.addTrauma(0.5 * (1 - dist / 10));
    }
  }
}
