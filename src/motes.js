// =====================================================================
// motes.js — ambient dust / data motes drifting in the air around the
// camera. Pure atmosphere (sells depth and scale), one draw call.
// Points live in a box around the camera and wrap around its edges.
// =====================================================================
import * as THREE from "three";

const COUNT = 450;
const BOX = 28; // metres

export class Motes {
  constructor(scene) {
    this.pos = new Float32Array(COUNT * 3);
    this.vel = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * BOX;
      this.pos[i * 3 + 1] = (Math.random() - 0.5) * BOX;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * BOX;
      this.vel[i * 3] = (Math.random() - 0.5) * 0.25;
      this.vel[i * 3 + 1] = 0.05 + Math.random() * 0.2;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
    }
    const geo = new THREE.BufferGeometry();
    this.attr = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", this.attr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mat = new THREE.PointsMaterial({
      color: 0x9aa4ff, size: 0.045, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  setColor(hex) {
    this.mat.color.set(hex);
  }

  update(dt, camPos) {
    const out = this.attr.array;
    const h = BOX / 2;
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      for (let a = 0; a < 3; a++) {
        let v = this.pos[i3 + a] + this.vel[i3 + a] * dt;
        // wrap relative to the camera so the field always surrounds you
        const c = a === 0 ? camPos.x : a === 1 ? camPos.y : camPos.z;
        let rel = v - c;
        if (rel > h) v -= BOX;
        else if (rel < -h) v += BOX;
        this.pos[i3 + a] = v;
        out[i3 + a] = v;
      }
    }
    this.attr.needsUpdate = true;
  }
}
