// =====================================================================
// physics.js — lightweight collision world (no physics library).
//
// Solid colliders are axis-aligned boxes or vertical cylinders.
// Colliders may move (moving platforms, presses…): they track their
// per-tick delta so the player can be carried and can inherit velocity.
// Lethal hitboxes ("killers") and triggers are separate from solids.
// =====================================================================
import * as THREE from "three";

let _nextId = 1;

export class Collider {
  /**
   * @param {object} o
   *  shape: 'box' | 'cyl'
   *  box:  center [x,y,z], half [hx,hy,hz]
   *  cyl:  center [x,y,z], radius, halfHeight
   */
  constructor(o) {
    this.id = _nextId++;
    this.shape = o.shape || "box";
    this.center = new THREE.Vector3().fromArray(o.center);
    this.half = new THREE.Vector3().fromArray(o.half || [0.5, 0.5, 0.5]);
    this.radius = o.radius || 0.5;
    if (this.shape === "cyl") this.half.set(this.radius, o.halfHeight || 0.5, this.radius);
    this.delta = new THREE.Vector3();    // movement during the current tick
    this.velocity = new THREE.Vector3(); // m/s, for inheriting momentum
    // conveyor belts: the surface moves while the collider stays put
    this.surfaceVelocity = o.surfaceVelocity ? new THREE.Vector3().fromArray(o.surfaceVelocity) : null;
    this.surface = o.surface || "safe";  // 'safe' | 'metal' | 'danger' (for sounds/visuals)
    this.enabled = true;
    this.userData = o.userData || {};
  }

  get top() {
    return this.center.y + this.half.y;
  }
  get bottom() {
    return this.center.y - this.half.y;
  }
  /** Top height at the start of this tick (before it moved). */
  get prevTop() {
    return this.top - this.delta.y;
  }
  get prevBottom() {
    return this.bottom - this.delta.y;
  }

  /** Move a dynamic collider to a new center; records delta/velocity. */
  moveTo(x, y, z, dt) {
    this.delta.set(x - this.center.x, y - this.center.y, z - this.center.z);
    this.velocity.copy(this.delta).multiplyScalar(dt > 0 ? 1 / dt : 0);
    this.center.set(x, y, z);
  }

  clearDelta() {
    this.delta.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
  }

  /** Horizontal overlap test with a circle (player footprint). Returns push info or null. */
  horizontalPen(px, pz, r) {
    if (this.shape === "cyl") {
      const dx = px - this.center.x;
      const dz = pz - this.center.z;
      const d = Math.hypot(dx, dz);
      const rr = r + this.radius;
      if (d >= rr) return null;
      if (d < 1e-6) return { nx: 1, nz: 0, pen: rr };
      return { nx: dx / d, nz: dz / d, pen: rr - d };
    }
    const minx = this.center.x - this.half.x, maxx = this.center.x + this.half.x;
    const minz = this.center.z - this.half.z, maxz = this.center.z + this.half.z;
    const qx = Math.min(Math.max(px, minx), maxx);
    const qz = Math.min(Math.max(pz, minz), maxz);
    const dx = px - qx, dz = pz - qz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return null;
    if (d2 > 1e-10) {
      const d = Math.sqrt(d2);
      return { nx: dx / d, nz: dz / d, pen: r - d };
    }
    // centre is inside the rectangle: push out through the nearest side
    const l = px - minx, rt = maxx - px, b = pz - minz, f = maxz - pz;
    const m = Math.min(l, rt, b, f);
    if (m === l) return { nx: -1, nz: 0, pen: l + r };
    if (m === rt) return { nx: 1, nz: 0, pen: rt + r };
    if (m === b) return { nx: 0, nz: -1, pen: b + r };
    return { nx: 0, nz: 1, pen: f + r };
  }
}

/** Oriented box hitbox used for lethal trap parts (hammer heads, blades…). */
export class OBBHitbox {
  constructor(halfExtents) {
    this.half = new THREE.Vector3().fromArray(halfExtents);
    this.matrixWorld = new THREE.Matrix4();
    this.inverse = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this.enabled = true;
  }

  /** Sync from an Object3D whose local origin is the box centre. */
  syncFrom(object3d) {
    object3d.updateWorldMatrix(true, false);
    this.matrixWorld.copy(object3d.matrixWorld);
    this.inverse.copy(this.matrixWorld).invert();
  }

  /** Distance test against a sphere (world center, radius). */
  hitsSphere(center, radius) {
    const p = this._p.copy(center).applyMatrix4(this.inverse); // box-local (assumes no scale)
    const cx = Math.max(-this.half.x, Math.min(p.x, this.half.x));
    const cy = Math.max(-this.half.y, Math.min(p.y, this.half.y));
    const cz = Math.max(-this.half.z, Math.min(p.z, this.half.z));
    const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
    return dx * dx + dy * dy + dz * dz < radius * radius;
  }

  /** Test against the player capsule (sampled as spheres along its axis). */
  hitsCapsule(cap) {
    for (const s of cap.samples) if (this.hitsSphere(s, cap.radius)) return true;
    return false;
  }
}

/**
 * Solid disc hitbox (saw blades). The disc lies in the local XY plane of
 * the synced object, normal = local Z.
 */
export class DiscHitbox {
  constructor(radius, thickness) {
    this.radius = radius;
    this.thick = thickness;
    this.half = new THREE.Vector3(radius, radius, thickness / 2); // for debug drawing
    this.matrixWorld = new THREE.Matrix4();
    this.inverse = new THREE.Matrix4();
    this.enabled = true;
    this._p = new THREE.Vector3();
  }

  syncFrom(object3d) {
    object3d.updateWorldMatrix(true, false);
    this.matrixWorld.copy(object3d.matrixWorld);
    this.inverse.copy(this.matrixWorld).invert();
  }

  hitsSphere(center, r) {
    const p = this._p.copy(center).applyMatrix4(this.inverse);
    const radial = Math.max(0, Math.hypot(p.x, p.y) - this.radius);
    const axial = Math.max(0, Math.abs(p.z) - this.thick / 2);
    return radial * radial + axial * axial < r * r;
  }

  hitsCapsule(cap) {
    for (const s of cap.samples) if (this.hitsSphere(s, cap.radius)) return true;
    return false;
  }
}

/** Axis-aligned trigger volume (checkpoints, goal). */
export class Trigger {
  constructor(center, half, onEnter) {
    this.box = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3().fromArray(center),
      new THREE.Vector3().fromArray(half).multiplyScalar(2),
    );
    this.onEnter = onEnter;
    this.inside = false;
  }
}

export class World {
  constructor() {
    this.colliders = [];
    this.killers = [];   // objects with hitsCapsule(cap) and enabled flag
    this.triggers = [];
    this.killY = -30;
  }

  addCollider(c) {
    this.colliders.push(c);
    return c;
  }

  addKiller(k) {
    this.killers.push(k);
    return k;
  }

  addTrigger(t) {
    this.triggers.push(t);
    return t;
  }

  clear() {
    this.colliders.length = 0;
    this.killers.length = 0;
    this.triggers.length = 0;
  }
}
