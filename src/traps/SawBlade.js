// =====================================================================
// SawBlade — spinning blade travelling along a rail.
//
// config:
//   path:    'linear' (ping-pong between from → to) or 'circle'
//   from,to: [x,y,z] blade centre end points (linear)
//   center, pathRadius: (circle, horizontal loop)
//   radius:  blade radius, thickness
//   buried:  true → blade half-sunk in a glowing floor slot, throwing sparks
//   period, offset
//
// Telegraph: always-visible glowing rail/slot shows exactly where the
// blade will travel; constant buzz; glowing teeth. Motion is eased and
// deterministic, so windows are learnable.
// =====================================================================
import * as THREE from "three";
import { Trap, cycle } from "./Trap.js";
import { DiscHitbox } from "../physics.js";
import { M } from "../materials.js";

const bladeGeoCache = new Map();
function bladeGeometry(radius, thickness) {
  const key = `${radius}_${thickness}`;
  if (bladeGeoCache.has(key)) return bladeGeoCache.get(key);
  const teeth = 18;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.65) / teeth) * Math.PI * 2;
    const a2 = ((i + 1) / teeth) * Math.PI * 2;
    const rIn = radius * 0.86;
    const p0 = [Math.cos(a0) * rIn, Math.sin(a0) * rIn];
    if (i === 0) shape.moveTo(p0[0], p0[1]);
    else shape.lineTo(p0[0], p0[1]);
    shape.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    shape.lineTo(Math.cos(a2) * rIn, Math.sin(a2) * rIn);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.12, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -thickness / 2);
  geo.userData.shared = true;
  bladeGeoCache.set(key, geo);
  return geo;
}

export class SawBlade extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = {
      path: "linear", from: [-3, 0.5, 0], to: [3, 0.5, 0], center: [0, 0.5, 0], pathRadius: 3,
      radius: 1.1, thickness: 0.12, buried: false, period: 3, offset: 0, spin: 14, ...config,
    });
    this.a = new THREE.Vector3().fromArray(c.from);
    this.b = new THREE.Vector3().fromArray(c.to);
    this.center = new THREE.Vector3().fromArray(c.center);

    // blade assembly: yaw group (faces along travel) → spinning blade
    this.yawGroup = new THREE.Group();
    this.group.add(this.yawGroup);
    this.blade = new THREE.Group();
    this.yawGroup.add(this.blade);
    const disc = new THREE.Mesh(bladeGeometry(c.radius, c.thickness), M.metalBright);
    disc.castShadow = true;
    this.blade.add(disc);
    // glowing teeth rim + hazard hub (the "danger" read)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(c.radius * 0.9, 0.045, 6, 40), M.dangerGlow);
    this.blade.add(rim);
    for (const s of [-1, 1]) {
      const hub = new THREE.Mesh(new THREE.CircleGeometry(c.radius * 0.55, 24), M.hazard);
      hub.position.z = s * (c.thickness / 2 + 0.005);
      if (s < 0) hub.rotation.y = Math.PI;
      this.blade.add(hub);
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, c.thickness + 0.3, 12), M.metalDark);
    axle.rotation.x = Math.PI / 2;
    this.yawGroup.add(axle);

    this.buildRail();

    this.hitbox = this.addKiller(new DiscHitbox(c.radius * 0.9, c.thickness + 0.08));
    this._p = new THREE.Vector3();
    this._dir = new THREE.Vector3(1, 0, 0);
    this._sparkAcc = 0;
    this.loop = null;
    this.update(0, 0, null);
  }

  /** The visible rail / floor slot telegraphs the blade's full path. */
  buildRail() {
    const c = this.cfg;
    if (c.path === "linear") {
      const len = this.a.distanceTo(this.b) + c.radius * 2;
      const mid = this.a.clone().add(this.b).multiplyScalar(0.5);
      const yaw = Math.atan2(-(this.b.z - this.a.z), this.b.x - this.a.x);
      const g = new THREE.Group();
      g.position.copy(mid);
      g.rotation.y = yaw;
      this.level.group.add(g);
      if (c.buried) {
        // floor slot: black gap with glowing magenta lips, at floor level
        const floorY = (c.floorY ?? mid.y) - mid.y;
        const slot = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.34), new THREE.MeshBasicMaterial({ color: 0x050508 }));
        slot.position.y = floorY + 0.012;
        g.add(slot);
        for (const s of [-1, 1]) {
          const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.05), M.dangerGlow);
          lip.position.set(0, floorY + 0.02, s * 0.2);
          g.add(lip);
        }
      } else {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.14), M.metalDark);
        rail.position.y = -c.radius - 0.15;
        g.add(rail);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.16), M.dangerGlow);
        strip.position.y = -c.radius - 0.07;
        g.add(strip);
      }
    } else {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(c.pathRadius, 0.06, 6, 64), M.dangerGlow);
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(this.center);
      ring.position.y = c.buried ? (c.floorY ?? this.center.y) + 0.02 : this.center.y - c.radius - 0.1;
      this.level.group.add(ring);
    }
  }

  positionAt(t, out, dirOut) {
    const c = this.cfg;
    const u = cycle(t, c.period, c.offset);
    if (c.path === "circle") {
      const a = u * Math.PI * 2;
      out.set(this.center.x + Math.cos(a) * c.pathRadius, this.center.y, this.center.z + Math.sin(a) * c.pathRadius);
      dirOut.set(-Math.sin(a), 0, Math.cos(a));
      return out;
    }
    let k = u < 0.5 ? u * 2 : 2 - u * 2;
    k = Math.min(1, Math.max(0, (k - 0.06) / 0.88));
    k = k * k * (3 - 2 * k);
    dirOut.subVectors(this.b, this.a).normalize();
    if (u >= 0.5) dirOut.negate();
    return out.lerpVectors(this.a, this.b, k);
  }

  update(t, dt, ctx) {
    const c = this.cfg;
    const p = this.positionAt(t, this._p, this._dir);
    this.group.position.copy(p);
    this.yawGroup.rotation.y = Math.atan2(-this._dir.z, this._dir.x);
    this.blade.rotation.z = -t * c.spin;
    this.hitbox.syncFrom(this.blade);

    if (!ctx) return;
    const dist = ctx.player.pos.distanceTo(p);
    // buzz loop only while near (saves audio nodes)
    if (dist < 32 && !this.loop) this.loop = ctx.audio.loop("saw", p);
    if (this.loop) {
      this.loop.setPosition(p);
      if (dist > 40) {
        this.loop.stop();
        this.loop = null;
      }
    }
    // sparks where a buried blade bites the floor
    if (c.buried && dist < 30) {
      this._sparkAcc += dt * 40;
      while (this._sparkAcc >= 1) {
        this._sparkAcc -= 1;
        const floorY = c.floorY ?? p.y;
        const h = floorY - p.y;
        const half = Math.sqrt(Math.max(0, c.radius * c.radius - h * h));
        // trailing contact point, sparks spray backwards
        ctx.particles.burst(
          { x: p.x - this._dir.x * half, y: floorY + 0.05, z: p.z - this._dir.z * half },
          { count: 1, color: 0xffb8ff, speed: 7, spread: 0.35, dir: [-this._dir.x * 0.7, 0.7, -this._dir.z * 0.7], life: 0.35, gravity: 22 },
        );
      }
    }
  }

  dispose() {
    if (this.loop) this.loop.stop();
    this.loop = null;
  }
}
