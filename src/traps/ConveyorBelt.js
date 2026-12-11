// =====================================================================
// ConveyorBelt — a walkable belt that drags the player (not lethal).
//
// config:
//   at:    [x, top, z] centre of the top surface
//   size:  [width, height, length]  (length runs along `dir`)
//   dir:   'x' | '-x' | 'z' | '-z'  direction the belt moves
//   speed: m/s
//
// Glowing blue chevrons scroll in the belt direction so the push is
// readable before you step on it.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap } from "./Trap.js";
import { Collider } from "../physics.js";
import { M, beltMaterial } from "../materials.js";

const DIRS = { x: [1, 0], "-x": [-1, 0], z: [0, 1], "-z": [0, -1] };

export class ConveyorBelt extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { at: [0, 0, 0], size: [4, 0.6, 10], dir: "-z", speed: 3, ...config });
    const [w, h, len] = c.size;
    const [dx, dz] = DIRS[c.dir] || DIRS["-z"];
    const center = [c.at[0], c.at[1] - h / 2, c.at[2]];

    // build along local -Z, then yaw so local -Z points along dir
    const g = new THREE.Group();
    g.position.fromArray(center);
    g.rotation.y = Math.atan2(-dx, -dz);
    this.group.add(g);

    this.mat = beltMaterial(w, len);
    const mats = [M.platformSide, M.platformSide, this.mat, M.platformSide, M.platformSide, M.platformSide];
    const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, len, 2, 0.05), mats);
    body.receiveShadow = true;
    body.castShadow = true;
    g.add(body);
    // end rollers
    const rollerGeo = new THREE.CylinderGeometry(h * 0.55, h * 0.55, w + 0.1, 16);
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(rollerGeo, M.metalMid);
      r.rotation.z = Math.PI / 2;
      r.position.z = s * (len / 2);
      g.add(r);
    }
    // side rails with blue (safe-machine) running lights
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), M.primaryGlow);
      rail.position.set(s * (w / 2 + 0.02), h / 2 - 0.08, 0);
      g.add(rail);
    }

    const alongX = dx !== 0;
    const half = alongX ? [len / 2, h / 2, w / 2] : [w / 2, h / 2, len / 2];
    this.addCollider(new Collider({ shape: "box", center, half, surfaceVelocity: [dx * c.speed, 0, dz * c.speed] }));
    this.mid = new THREE.Vector3().fromArray(center);
    this.loop = null;
  }

  update(t, dt, ctx) {
    // texture v grows toward local -Z → offset decreases to move the pattern along the belt
    this.mat.map.offset.y = -((t * this.cfg.speed) / 2) % 1;
    if (!ctx) return;
    const dist = ctx.player.pos.distanceTo(this.mid);
    if (dist < 18 && !this.loop) this.loop = ctx.audio.loop("belt", this.mid);
    if (this.loop && dist > 24) {
      this.loop.stop();
      this.loop = null;
    }
  }

  dispose() {
    if (this.loop) this.loop.stop();
    this.loop = null;
  }
}
