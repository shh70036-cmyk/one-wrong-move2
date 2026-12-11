// =====================================================================
// particles.js — pooled additive spark / dust particles (one draw call).
// Used for metal sparks (saws, presses, crates), steam puffs and
// checkpoint bursts. Colours are HDR (>1) so they bloom.
// =====================================================================
import * as THREE from "three";

const MAX = 1200;

export class Particles {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.base = new Float32Array(MAX * 3);
    this.cursor = 0;
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -9999;

    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", this.posAttr);
    geo.setAttribute("color", this.colAttr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); // never culled

    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.09, vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this._c = new THREE.Color();
  }

  /**
   * Emit a burst.
   * o: { count, color, speed, spread (0..1, 1 = sphere), dir [x,y,z], life, gravity, intensity, jitter }
   */
  burst(p, o = {}) {
    const count = o.count ?? 20;
    const c = this._c.set(o.color ?? 0xffb0ff);
    const k = o.intensity ?? 4;
    const speed = o.speed ?? 6;
    const spread = o.spread ?? 1;
    const dir = o.dir || [0, 1, 0];
    const life = o.life ?? 0.6;
    const g = o.gravity ?? 18;
    const jit = o.jitter ?? 0.05;
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      const i3 = i * 3;
      // random direction blended between `dir` and a random sphere direction
      let rx = Math.random() * 2 - 1, ry = Math.random() * 2 - 1, rz = Math.random() * 2 - 1;
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx = dir[0] * (1 - spread) + (rx / rl) * spread;
      ry = dir[1] * (1 - spread) + (ry / rl) * spread;
      rz = dir[2] * (1 - spread) + (rz / rl) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.pos[i3] = p.x + (Math.random() - 0.5) * jit;
      this.pos[i3 + 1] = p.y + (Math.random() - 0.5) * jit;
      this.pos[i3 + 2] = p.z + (Math.random() - 0.5) * jit;
      this.vel[i3] = rx * s;
      this.vel[i3 + 1] = ry * s;
      this.vel[i3 + 2] = rz * s;
      const l = life * (0.6 + Math.random() * 0.6);
      this.life[i] = l;
      this.maxLife[i] = l;
      this.grav[i] = g;
      this.base[i3] = c.r * k;
      this.base[i3 + 1] = c.g * k;
      this.base[i3 + 2] = c.b * k;
    }
  }

  update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      const i3 = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i3 + 1] = -9999;
        this.col[i3] = this.col[i3 + 1] = this.col[i3 + 2] = 0;
        continue;
      }
      this.vel[i3 + 1] -= this.grav[i] * dt;
      const drag = 1 - Math.min(1, dt * 1.5);
      this.vel[i3] *= drag;
      this.vel[i3 + 2] *= drag;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      this.col[i3] = this.base[i3] * f;
      this.col[i3 + 1] = this.base[i3 + 1] * f;
      this.col[i3 + 2] = this.base[i3 + 2] * f;
    }
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }

  clear() {
    this.life.fill(0);
    for (let i = 0; i < MAX; i++) {
      this.pos[i * 3 + 1] = -9999;
      this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0;
    }
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }
}
