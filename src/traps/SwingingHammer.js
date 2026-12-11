// =====================================================================
// SwingingHammer — giant pendulum hammer swinging across the path.
//
// config:
//   pos:     [x,y,z] pivot position (top of the arm)
//   length:  pivot → head centre distance (m)
//   axis:    'z' (swings across a path running along Z) or 'x'
//   angle:   max swing angle in degrees
//   period:  seconds for a full back-and-forth swing
//   offset:  0..1 phase offset (lets several hammers interleave)
//   head:    [w,h,d] head size (w = along the swing)
//
// Telegraph: the striking faces glow brighter as the head approaches
// the bottom of its arc; a ratchet "click-click" sounds at each apex,
// a whoosh accompanies the sweep, and the camera shakes when close.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap } from "./Trap.js";
import { OBBHitbox } from "../physics.js";
import { M } from "../materials.js";
import { BRAND } from "../config.js";

export class SwingingHammer extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = {
      pos: [0, 10, 0],
      length: 7,
      axis: "z",
      angle: 65,
      period: 2.6,
      offset: 0,
      head: [2.6, 1.6, 1.6],
      ...config,
    });
    this.amp = THREE.MathUtils.degToRad(c.angle);

    // root at pivot; rotate so local X is always the swing direction
    this.group.position.fromArray(c.pos);
    if (c.axis === "x") this.group.rotation.y = Math.PI / 2;

    // static mount: overhead I-beam + bracket
    const beam = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.8, 9, 2, 0.08), M.metalDark);
    beam.position.y = 0.9;
    beam.rotation.y = Math.PI / 2;
    beam.castShadow = true;
    this.group.add(beam);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.4, 20), M.metalMid);
    hub.rotation.x = Math.PI / 2;
    this.group.add(hub);
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 12), M.violetGlow);
    hubCap.rotation.x = Math.PI / 2;
    this.group.add(hubCap);

    // swinging part
    this.swing = new THREE.Group();
    this.group.add(this.swing);

    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.35, c.length, 0.5, 2, 0.06), M.metalMid);
    arm.position.y = -c.length / 2;
    arm.castShadow = true;
    this.swing.add(arm);

    // head: hazard-striped block with magenta glowing strike plates
    const [hw, hh, hd] = c.head;
    this.head = new THREE.Group();
    this.head.position.y = -c.length;
    this.swing.add(this.head);

    const headMesh = new THREE.Mesh(new RoundedBoxGeometry(hw * 0.78, hh, hd, 3, 0.12), M.hazard);
    headMesh.castShadow = true;
    this.head.add(headMesh);

    // collar where arm meets head
    const collar = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.35, hd * 1.05, 2, 0.06), M.metalDark);
    collar.position.y = hh / 2 + 0.1;
    this.head.add(collar);

    // strike plates — own material so we can ramp the telegraph glow
    this.glowMat = new THREE.MeshStandardMaterial({
      color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 1, metalness: 0.3, roughness: 0.35,
    });
    const plateGeo = new RoundedBoxGeometry(hw * 0.11, hh * 1.06, hd * 1.06, 2, 0.05);
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(plateGeo, this.glowMat);
      plate.position.x = side * (hw * 0.78 / 2 + hw * 0.05);
      plate.castShadow = true;
      this.head.add(plate);
    }

    // lethal hitbox (slightly smaller than the visual — fair, never cheap)
    this.hitbox = this.addKiller(new OBBHitbox([hw * 0.48, hh * 0.46, hd * 0.46]));
    this.hitbox.sourceObject = this.head;

    this.worldHead = new THREE.Vector3();
    this._lastApex = null;
    this._lastSweep = null;
    this.update(0, 0, null);
  }

  /** Swing angle at time t (pure function → deterministic & fair). */
  angleAt(t) {
    const u = t / this.cfg.period + this.cfg.offset;
    return this.amp * Math.sin(u * Math.PI * 2);
  }

  update(t, dt, ctx) {
    const a = this.angleAt(t);
    this.swing.rotation.z = a;
    this.hitbox.syncFrom(this.head);
    this.head.getWorldPosition(this.worldHead);

    // telegraph glow: brightest when crossing the bottom (the strike zone)
    const k = 1 - Math.abs(a) / this.amp;
    this.glowMat.emissiveIntensity = 0.5 + 3.2 * k * k;

    if (!ctx) return;
    const u = t / this.cfg.period + this.cfg.offset;
    const dist = ctx.player.pos.distanceTo(this.worldHead);

    // apex → ratchet click telegraph
    const apex = Math.floor(u * 2 + 0.5);
    if (this._lastApex !== null && apex !== this._lastApex && dist < 40) {
      ctx.audio.ratchet(this.worldHead, 3, 0.8);
      // the pivot's ratchet throws a few sparks at each apex (telegraph + juice)
      const p = this.group.position;
      ctx.particles.burst({ x: p.x, y: p.y, z: p.z }, { count: 10, color: 0xffd0ff, intensity: 4, speed: 4, life: 0.45, spread: 0.8, dir: [0, -1, 0] });
    }
    this._lastApex = apex;

    // slightly before the bottom → whoosh
    const sweep = Math.floor(u * 2 + 0.12);
    if (this._lastSweep !== null && sweep !== this._lastSweep && dist < 45) {
      ctx.audio.whoosh(this.worldHead, 1);
    }
    this._lastSweep = sweep;

    // camera shake when it passes close by
    if (dist < 6 && k > 0.85) ctx.rig.addTrauma(0.9 * dt * (6 - dist));
  }
}
