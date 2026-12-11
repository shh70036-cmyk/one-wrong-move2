// =====================================================================
// debug.js — F1 developer overlay.
//   F1  toggle panel        H  show hitboxes      G  invincibility
//   0   teleport to spawn   1-9 teleport to checkpoint N
// =====================================================================
import * as THREE from "three";

const _s = new THREE.Vector3();

export class Debug {
  constructor(scene) {
    this.scene = scene;
    this.enabled = false;
    this.showHitboxes = false;
    this.god = false;
    this.helpers = new THREE.Group();
    this.helpers.visible = false;
    scene.add(this.helpers);
    this.items = [];
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this.fps = 0;
    this.matSolid = new THREE.LineBasicMaterial({ color: 0x00ff88, depthTest: false, transparent: true, opacity: 0.7 });
    this.matKill = new THREE.LineBasicMaterial({ color: 0xff2266, depthTest: false });
    this.matTrig = new THREE.LineBasicMaterial({ color: 0x3399ff, depthTest: false, transparent: true, opacity: 0.6 });
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.showHitboxes = false;
      this.helpers.visible = false;
    }
  }

  /** Returns true if the key was handled. */
  handleKey(code, game) {
    if (!this.enabled) return false;
    if (code === "KeyH") {
      this.showHitboxes = !this.showHitboxes;
      this.helpers.visible = this.showHitboxes;
      return true;
    }
    if (code === "KeyG") {
      this.god = !this.god;
      return true;
    }
    const m = /^Digit(\d)$/.exec(code);
    if (m) {
      game.debugTeleport(parseInt(m[1], 10));
      return true;
    }
    return false;
  }

  /** Build wireframes for every collider, killer and trigger of a level. */
  rebuild(level) {
    this.helpers.clear();
    this.items.forEach((it) => it.obj.geometry.dispose());
    this.items = [];
    const w = level.world;
    for (const c of w.colliders) {
      const geo = c.shape === "cyl"
        ? new THREE.EdgesGeometry(new THREE.CylinderGeometry(c.radius, c.radius, c.half.y * 2, 12))
        : new THREE.EdgesGeometry(new THREE.BoxGeometry(c.half.x * 2, c.half.y * 2, c.half.z * 2));
      const obj = new THREE.LineSegments(geo, this.matSolid);
      obj.renderOrder = 999;
      this.helpers.add(obj);
      this.items.push({ obj, collider: c });
    }
    for (const k of w.killers) {
      if (!k.half || !k.matrixWorld) continue; // custom killers (crushers) have no box
      const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(k.half.x * 2, k.half.y * 2, k.half.z * 2));
      const obj = new THREE.LineSegments(geo, this.matKill);
      obj.matrixAutoUpdate = false;
      obj.renderOrder = 999;
      this.helpers.add(obj);
      this.items.push({ obj, killer: k, h0: k.half.clone() });
    }
    for (const t of w.triggers) {
      const size = t.box.getSize(new THREE.Vector3());
      const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z));
      const obj = new THREE.LineSegments(geo, this.matTrig);
      t.box.getCenter(obj.position);
      obj.renderOrder = 999;
      this.helpers.add(obj);
      this.items.push({ obj });
    }
  }

  update(dt, game) {
    this._fpsAcc += dt;
    this._fpsFrames++;
    if (this._fpsAcc >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAcc);
      this._fpsAcc = 0;
      this._fpsFrames = 0;
    }
    if (this.showHitboxes) {
      for (const it of this.items) {
        if (it.collider) {
          it.obj.position.copy(it.collider.center);
          it.obj.visible = it.collider.enabled;
        } else if (it.killer) {
          // live half-extents (drills change length) via scale on a unit box
          it.obj.matrix.copy(it.killer.matrixWorld);
          it.obj.matrix.scale(_s.set(it.killer.half.x / it.h0.x, it.killer.half.y / it.h0.y, it.killer.half.z / it.h0.z));
          it.obj.visible = it.killer.enabled !== false;
        }
      }
    }
    if (!this.enabled) return null;
    const p = game.player;
    return [
      "DEBUG  (F1 to close)",
      `fps        ${this.fps}`,
      `state      ${game.state}`,
      `pos        ${p.pos.x.toFixed(2)}, ${p.pos.y.toFixed(2)}, ${p.pos.z.toFixed(2)}`,
      `vel        ${p.vel.x.toFixed(2)}, ${p.vel.y.toFixed(2)}, ${p.vel.z.toFixed(2)}`,
      `speed      ${p.horizontalSpeed.toFixed(2)} m/s`,
      `grounded   ${p.onGround}`,
      `checkpoint ${game.cpIndex}`,
      "",
      `[H] hitboxes      ${this.showHitboxes ? "ON" : "off"}`,
      `[G] invincible    ${this.god ? "ON" : "off"}`,
      `[0] spawn   [1-9] checkpoint N`,
    ].join("\n");
  }
}
