// =====================================================================
// LaserGrid — beams between two emitter posts.
//
// config:
//   from, to: [x, floorTop, z] the two post base points
//   beams:    array of beam heights above the floor, e.g. [0.4, 1.2]
//   mode:     'blink' (on/off), 'sweep' (one beam moving up/down) or
//             'static' (always on: slide under / jump over)
//   period, offset
//   onTime:   seconds ON per cycle (blink)
//   sweep:    { min, max } heights (sweep)
//
// Telegraph: blink beams flicker as a thin dim line for 0.6 s with an
// electric crackle before turning lethal. Sweep beams are always visible.
// =====================================================================
import * as THREE from "three";
import { Trap, cycle } from "./Trap.js";
import { OBBHitbox } from "../physics.js";
import { M } from "../materials.js";
import { BRAND } from "../config.js";

export class LaserGrid extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = {
      from: [-3, 0, 0], to: [3, 0, 0], beams: [1.0], mode: "blink", period: 3, offset: 0, onTime: 1.2, warnTime: 0.6,
      sweep: { min: 0.3, max: 2.2 }, postHeight: 3, ...config,
    });
    this.a = new THREE.Vector3().fromArray(c.from);
    this.b = new THREE.Vector3().fromArray(c.to);
    const len = this.a.distanceTo(this.b);
    const mid = this.a.clone().add(this.b).multiplyScalar(0.5);
    const yaw = Math.atan2(-(this.b.z - this.a.z), this.b.x - this.a.x);
    this.floorY = this.a.y;

    // posts
    for (const p of [this.a, this.b]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, c.postHeight, 0.35), M.metalDark);
      post.position.set(p.x, p.y + c.postHeight / 2, p.z);
      post.castShadow = true;
      this.group.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), M.dangerGlow);
      cap.position.set(p.x, p.y + c.postHeight + 0.05, p.z);
      this.group.add(cap);
    }

    // beams
    this.coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(BRAND.accent).multiplyScalar(4), toneMapped: false });
    this.haloMat = new THREE.MeshBasicMaterial({ color: BRAND.accent, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    const heights = c.mode === "sweep" ? [c.sweep.min] : c.beams;
    if (c.mode === "static") this.coreMat.color.multiplyScalar(0.8);
    this.beams = heights.map((h) => {
      const g = new THREE.Group();
      g.position.set(mid.x, this.floorY + h, mid.z);
      g.rotation.y = yaw;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6), this.coreMat);
      core.rotation.z = Math.PI / 2;
      g.add(core);
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 8), this.haloMat);
      halo.rotation.z = Math.PI / 2;
      g.add(halo);
      this.group.add(g);
      const hb = this.addKiller(new OBBHitbox([len / 2, 0.06, 0.06]));
      return { g, h, hb };
    });
    this.mid = mid;
    this.update(0, 0, null);
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    let on = true, warn = false;
    if (c.mode === "static") {
      on = true; // always-on beam: slide under it or jump over it
    } else if (c.mode === "blink") {
      const s = cycle(t, c.period, c.offset) * c.period;
      on = s < c.onTime;
      warn = !on && s > c.period - c.warnTime;
    } else {
      const k = 0.5 - 0.5 * Math.cos(cycle(t, c.period, c.offset) * Math.PI * 2);
      const y = c.sweep.min + (c.sweep.max - c.sweep.min) * k;
      this.beams[0].g.position.y = this.floorY + y;
    }
    const flicker = warn && Math.sin(t * 70) > 0;
    for (const b of this.beams) {
      b.g.visible = on || flicker;
      b.g.scale.set(1, on ? 1 : 0.35, on ? 1 : 0.35);
      b.hb.enabled = on;
      b.hb.syncFrom(b.g);
    }
    this.haloMat.opacity = on ? 0.25 + Math.sin(t * 40) * 0.05 : 0.1;

    if (!ctx || c.mode !== "blink") return;
    const ch = this.phaseChange(on ? "on" : warn ? "warn" : "off");
    const pos = { x: this.mid.x, y: this.floorY + 1, z: this.mid.z };
    if (ctx.player.pos.distanceTo(this.mid) > 30) return;
    if (ch === "warn") ctx.audio.zap(pos, 0.4);
    if (ch === "on") ctx.audio.zap(pos, 1);
  }
}
