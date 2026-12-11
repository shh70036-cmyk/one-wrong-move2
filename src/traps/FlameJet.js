// =====================================================================
// FlameJet — nozzle that bursts a column of (brand-magenta) plasma flame.
//
// config:
//   pos:    [x,y,z] nozzle mouth (on floor or wall surface)
//   dir:    [x,y,z] burst direction (default up)
//   length: flame length, radius: flame radius
//   period, offset, warn (s), burn (s)
//
// Telegraph: a small pilot flame flickers + rising hiss for `warn`
// seconds before the full burst.
// =====================================================================
import * as THREE from "three";
import { Trap, cycle } from "./Trap.js";
import { OBBHitbox } from "../physics.js";
import { M } from "../materials.js";
import { BRAND } from "../config.js";

const Y = new THREE.Vector3(0, 1, 0);

export class FlameJet extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { pos: [0, 0, 0], dir: [0, 1, 0], length: 3.5, radius: 0.55, period: 3, offset: 0, warn: 0.75, burn: 1.1, ...config });
    this.dir = new THREE.Vector3().fromArray(c.dir).normalize();
    this.group.position.fromArray(c.pos);
    this.group.quaternion.setFromUnitVectors(Y, this.dir);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(c.radius * 0.7, c.radius * 0.95, 0.3, 16), M.hazard);
    nozzle.position.y = -0.1;
    this.group.add(nozzle);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(c.radius * 0.7, 0.05, 6, 20), M.dangerGlow);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.05;
    this.group.add(lip);

    // flame = nested additive cones
    this.flame = new THREE.Group();
    this.group.add(this.flame);
    // kept below heavy bloom levels: a whole row burning must not white-out the screen
    const layers = [
      { color: new THREE.Color(BRAND.secondary).multiplyScalar(1.1), r: 1.0, op: 0.22 },
      { color: new THREE.Color(BRAND.accent).multiplyScalar(1.4), r: 0.7, op: 0.32 },
      { color: new THREE.Color(0xffe0ff).multiplyScalar(1.3), r: 0.32, op: 0.45 },
    ];
    this.cones = layers.map((l) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(c.radius * l.r, 1, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: l.op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      );
      m.rotation.x = Math.PI; // point up: wide at nozzle
      this.flame.add(m);
      return m;
    });

    this.anchor = new THREE.Object3D();
    this.anchor.position.y = c.length / 2;
    this.group.add(this.anchor);
    this.hitbox = this.addKiller(new OBBHitbox([c.radius * 0.8, c.length / 2, c.radius * 0.8]));
    this.hitbox.syncFrom(this.anchor);
    this.mouth = new THREE.Vector3();
    this.update(0, 0, null);
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const s = cycle(t, c.period, c.offset) * c.period;
    const burning = s < c.burn;
    const warning = !burning && s > c.period - c.warn;
    let len = 0;
    if (burning) {
      const ramp = Math.min(1, s / 0.08);
      len = c.length * ramp * (0.92 + 0.08 * Math.sin(t * 50));
    } else if (warning) {
      len = 0.35 + 0.15 * Math.sin(t * 40);
    }
    this.flame.visible = len > 0.01;
    this.flame.scale.set(1, Math.max(0.01, len), 1);
    this.flame.position.y = len / 2;
    this.cones.forEach((m, i) => (m.scale.x = m.scale.z = 1 + 0.08 * Math.sin(t * 37 + i * 2)));
    this.hitbox.enabled = burning && s > 0.04;

    if (!ctx) return;
    const ch = this.phaseChange(burning ? "burn" : warning ? "warn" : "off");
    this.group.getWorldPosition(this.mouth);
    const dist = ctx.player.pos.distanceTo(this.mouth);
    if (dist > 35) return;
    if (ch === "warn") ctx.audio.hiss(this.mouth, c.warn, 0.7);
    if (ch === "burn") {
      ctx.audio.roar(this.mouth, c.burn, 1);
      if (dist < 6) ctx.rig.addTrauma(0.2);
    }
    if (burning && Math.random() < dt * 30) {
      const tip = this.mouth.clone().addScaledVector(this.dir, len);
      ctx.particles.burst(tip, { count: 2, color: 0xff80ff, speed: 2, gravity: -4, life: 0.5, spread: 0.6, dir: this.dir.toArray() });
    }
  }
}
