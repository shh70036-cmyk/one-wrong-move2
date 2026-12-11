// =====================================================================
// MovingPlatform — safe platform that travels between two points with
// smooth ease-in/out and short pauses at each end. Carries the player
// (the controller inherits its per-tick delta and velocity).
//
// config: from [x,y,z], to [x,y,z], size [w,h,d], period (s), offset (0..1)
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap } from "./Trap.js";
import { Collider } from "../physics.js";
import { M, safeTopMaterial } from "../materials.js";

export class MovingPlatform extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { from: [0, 0, 0], to: [0, 0, -8], size: [3, 0.5, 3], period: 5, offset: 0, ...config });
    this.a = new THREE.Vector3().fromArray(c.from);
    this.b = new THREE.Vector3().fromArray(c.to);
    const [w, h, d] = c.size;

    const top = safeTopMaterial(w / 2, d / 2);
    const mats = [M.platformSide, M.platformSide, top, M.platformSide, M.platformSide, M.platformSide];
    this.mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.06), mats);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group.add(this.mesh);

    // blue running lights under the rim => "machine part, but safe"
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.06, 0.06), M.primaryGlow);
    for (const s of [-1, 1]) {
      const m = strip.clone();
      m.position.set(0, -h / 2 + 0.05, s * (d / 2 + 0.01));
      this.mesh.add(m);
    }
    // a visible rail showing where it travels
    const railLen = this.a.distanceTo(this.b) + d;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, railLen), M.metalDark);
    rail.position.copy(this.a).add(this.b).multiplyScalar(0.5);
    rail.position.y -= h / 2 + 0.6;
    rail.lookAt(this.b.x, rail.position.y, this.b.z);
    level.group.add(rail);

    this.collider = this.addCollider(new Collider({ shape: "box", center: c.from, half: [w / 2, h / 2, d / 2] }));
    this._p = new THREE.Vector3();
    this.place(0, 0);
    this.collider.clearDelta();
  }

  /** Position at time t: eased ping-pong with ~15% dwell at each end. */
  positionAt(t, out) {
    const u = ((t / this.cfg.period + this.cfg.offset) % 1 + 1) % 1;
    let k = u < 0.5 ? u * 2 : 2 - u * 2;                 // 0→1→0
    k = Math.min(1, Math.max(0, (k - 0.15) / 0.7));        // dwell at ends
    k = k * k * (3 - 2 * k);                               // smoothstep
    return out.lerpVectors(this.a, this.b, k);
  }

  place(t, dt) {
    const p = this.positionAt(t, this._p);
    this.collider.moveTo(p.x, p.y, p.z, dt);
    this.mesh.position.copy(p);
  }

  update(t, dt) {
    this.place(t, dt);
  }
}
