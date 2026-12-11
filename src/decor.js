// =====================================================================
// decor.js — background set dressing (NOT hazards, no collision).
// Giant turning gears, pipes, distant pistons, logo banners, signage,
// tutorial signs and the glowing abyss far below. Sells the scale of
// "a huge machine" while gameplay stays readable.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { M, logoTexture, signTexture, labelTexture, wallPanelMaterial } from "./materials.js";
import { Collider } from "./physics.js";

// ---------------------------------------------------------------------
// geometry caches (shared by all instances)
// ---------------------------------------------------------------------
const gearGeoCache = new Map();

function gearGeometry(radius, teeth, depth) {
  const key = `${radius}_${teeth}_${depth}`;
  if (gearGeoCache.has(key)) return gearGeoCache.get(key);
  const shape = new THREE.Shape();
  const rOut = radius, rIn = radius * 0.86;
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 4 === 0 || i % 4 === 1 ? rOut : rIn;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // centre hole
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.16, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  // spoke windows
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + 0.12, a1 = ((i + 1) / n) * Math.PI * 2 - 0.12;
    const w = new THREE.Path();
    w.absarc(0, 0, radius * 0.7, a0, a1, false);
    w.absarc(0, 0, radius * 0.3, a1, a0, true);
    w.closePath();
    shape.holes.push(w);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: depth * 0.12, bevelSize: radius * 0.015, bevelSegments: 1, curveSegments: 10,
  });
  geo.translate(0, 0, -depth / 2);
  gearGeoCache.set(key, geo);
  geo.userData.shared = true;
  return geo;
}

// ---------------------------------------------------------------------
// Decor builders. Each returns an optional animate(t, dt) function.
// ---------------------------------------------------------------------
export function addGear(level, d) {
  const geo = gearGeometry(d.radius || 8, d.teeth || 24, d.depth || 1.5);
  const mesh = new THREE.Mesh(geo, d.glow ? M.violetMetal : M.metalDark);
  mesh.position.fromArray(d.pos);
  if (d.axis === "x") mesh.rotation.y = Math.PI / 2;
  if (d.axis === "y") mesh.rotation.x = Math.PI / 2;
  level.group.add(mesh);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry((d.radius || 8) * 0.12, (d.radius || 8) * 0.12, (d.depth || 1.5) * 1.6, 16), M.violetGlow);
  hub.rotation.x = Math.PI / 2;
  mesh.add(hub);
  const speed = d.speed ?? 0.15;
  return (t) => {
    mesh.rotation.z = t * speed + (d.phase || 0);
  };
}

export function addPipe(level, d) {
  const a = new THREE.Vector3().fromArray(d.from);
  const b = new THREE.Vector3().fromArray(d.to);
  const len = a.distanceTo(b);
  const r = d.radius || 0.6;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14, 1), d.glow ? M.violetMetal : M.metalMid);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  level.group.add(mesh);
  // flange rings every few metres
  const ringGeo = new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.25, 14);
  const count = Math.floor(len / 6);
  for (let i = 1; i <= count; i++) {
    const ring = new THREE.Mesh(ringGeo, M.metalDark);
    ring.position.y = -len / 2 + (i / (count + 1)) * len;
    mesh.add(ring);
  }
  return null;
}

/** Background piston pumping up and down (decor only, far from the path). */
export function addPiston(level, d) {
  const g = new THREE.Group();
  g.position.fromArray(d.pos);
  level.group.add(g);
  const h = d.height || 14;
  const housing = new THREE.Mesh(new RoundedBoxGeometry(3, h * 0.5, 3, 2, 0.2), M.metalDark);
  housing.position.y = h * 0.75;
  g.add(housing);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, h * 0.6, 16), M.metalBright);
  g.add(rod);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(4, 1.2, 4, 2, 0.2), M.hazard);
  g.add(foot);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.15, 3.1), M.violetGlow);
  glow.position.y = h * 0.52;
  g.add(glow);
  const period = d.period || 3.2;
  const off = d.offset || 0;
  return (t) => {
    const u = ((t / period + off) % 1 + 1) % 1;
    // fast slam down, slow rise
    const k = u < 0.2 ? 1 - (u / 0.2) ** 2 : ((u - 0.2) / 0.8) ** 0.8;
    const y = k * h * 0.35;
    rod.position.y = h * 0.3 + y;
    foot.position.y = y;
  };
}

/** Big logo banner. variant 'dark' (white logo on brand gradient) or 'light'. */
export function addBanner(level, d) {
  const w = d.width || 16;
  const h = w * (640 / 2048);
  const tex = logoTexture(d.variant || "dark");
  const mat = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: d.glow ?? 0.85, roughness: 0.6, metalness: 0.1,
  });
  const g = new THREE.Group();
  g.position.fromArray(d.pos);
  g.rotation.y = d.rotY || 0;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  g.add(plane);
  const frame = new THREE.Mesh(new RoundedBoxGeometry(w + 0.6, h + 0.6, 0.4, 2, 0.1), M.metalDark);
  frame.position.z = -0.25;
  g.add(frame);
  level.group.add(g);
  return null;
}

/** Floating code-style tutorial sign. */
export function addSign(level, d) {
  const { texture, aspect } = signTexture(d.lines, { title: d.title });
  const w = d.width || 4;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, toneMapped: false });
  mat.color.setScalar(0.92);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / aspect), mat);
  mesh.position.fromArray(d.pos);
  mesh.rotation.y = d.rotY || 0;
  level.group.add(mesh);
  const baseY = d.pos[1];
  return (t) => {
    mesh.position.y = baseY + Math.sin(t * 1.3 + d.pos[2]) * 0.06;
  };
}

/** Painted wall text / factory signage. */
export function addLabel(level, d) {
  const tex = labelTexture(d.text, { color: d.color || "#ffffff", font: d.mono ? "'JetBrains Mono', monospace" : undefined });
  const w = d.width || 10;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, opacity: d.opacity ?? 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), mat);
  mesh.position.fromArray(d.pos);
  mesh.rotation.y = d.rotY || 0;
  level.group.add(mesh);
  return null;
}

/** Glowing grid floor far below (you fall into it → death). */
export function addAbyss(level, d) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), M.abyss);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = d.y ?? -60;
  level.group.add(mesh);
  return null;
}

/** Huge wall slab with vertical ribs (encloses the machine hall). */
export function addWall(level, d) {
  const [w, h, t] = d.size;
  const g = new THREE.Group();
  g.position.fromArray(d.pos);
  g.rotation.y = d.rotY || 0;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), M.platformSide);
  g.add(slab);
  const ribGeo = new THREE.BoxGeometry(1.2, h, 1.2);
  const n = Math.floor(w / 12);
  for (let i = 0; i <= n; i++) {
    const rib = new THREE.Mesh(ribGeo, M.metalDark);
    rib.position.set(-w / 2 + (i / n) * w, 0, t / 2 + 0.6);
    g.add(rib);
  }
  // emissive accent lines (brand violet) along the wall
  const lineGeo = new THREE.BoxGeometry(w, 0.2, 0.2);
  for (const y of d.lines || [-h * 0.2, h * 0.15]) {
    const l = new THREE.Mesh(lineGeo, M.violetGlow);
    l.position.set(0, y, t / 2 + 0.1);
    g.add(l);
  }
  level.group.add(g);
  return null;
}

/**
 * Neon chamber (enclosed sci-fi room): panelled walls with light strips,
 * glowing trims along floor & ceiling lines, ceiling light bars.
 * Walls are SOLID colliders. Floors are separate platforms (type 'neon')
 * so rooms can have pits.
 *
 * d: { x:[x0,x1], z:[zStart,zEnd] (zStart > zEnd), floorY, height,
 *      bottom (wall base, below pits), doorFront, doorBack (door widths,
 *      0 = closed wall, omitted = open), doorX (door centre), trim (hex) }
 */
const _trimMats = new Map();
function trimMaterial(color) {
  if (!_trimMats.has(color)) {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4 });
    m.userData.shared = true;
    _trimMats.set(color, m);
  }
  return _trimMats.get(color);
}

export function addRoom(level, d) {
  const [x0, x1] = d.x;
  const [zA, zB] = d.z; // zA (entrance) > zB (exit)
  const fy = d.floorY ?? 0;
  const H = d.height ?? 8;
  const bottom = d.bottom ?? fy - 30;
  const top = fy + H;
  const wallH = top - bottom;
  const cy = (top + bottom) / 2;
  const len = zA - zB;
  const width = x1 - x0;
  const cx = (x0 + x1) / 2;
  const T = 1; // wall thickness
  const trim = trimMaterial(d.trim ?? 0x5a68ff);
  const dark = M.platformSide;
  const g = new THREE.Group();
  level.group.add(g);

  const addBox = (w, h, dd, x, y, z, mats, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mats);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
    if (solid) level.world.addCollider(new Collider({ shape: "box", center: [x, y, z], half: [w / 2, h / 2, dd / 2], surface: "metal" }));
    return m;
  };

  // panel material sized to the visible part (floor → ceiling) of each wall
  const sidePanel = wallPanelMaterial(len, H, d.panel ?? 0x9aa4ff);
  // side walls: panel face only on the inner side; panels shown above floor via a separate face mesh
  addBox(T, wallH, len, x0 - T / 2, cy, (zA + zB) / 2, dark);
  addBox(T, wallH, len, x1 + T / 2, cy, (zA + zB) / 2, dark);
  for (const [x, ry] of [[x0 + 0.01, Math.PI / 2], [x1 - 0.01, -Math.PI / 2]]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(len, H), sidePanel);
    face.position.set(x, fy + H / 2, (zA + zB) / 2);
    face.rotation.y = ry;
    face.receiveShadow = true;
    g.add(face);
    // floor-line + ceiling-line trims
    for (const y of [fy + 0.06, top - 0.25]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), trim);
      t.position.set(x + (ry > 0 ? 0.04 : -0.04), y, (zA + zB) / 2);
      g.add(t);
    }
  }

  // end walls with optional door openings
  const endWall = (z, doorW, inward) => {
    if (doorW === undefined) return;
    const dx = d.doorX ?? cx;
    const panel = wallPanelMaterial(width, H, d.panel ?? 0x9aa4ff);
    if (!doorW) {
      addBox(width + 2 * T, wallH, T, cx, cy, z - inward * T / 2, dark);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(width, H), panel);
      face.position.set(cx, fy + H / 2, z + inward * 0.01 - inward * 0);
      face.rotation.y = inward > 0 ? 0 : Math.PI;
      g.add(face);
      return;
    }
    const l0 = x0 - T, l1 = dx - doorW / 2, r0 = dx + doorW / 2, r1 = x1 + T;
    if (l1 - l0 > 0.01) addBox(l1 - l0, wallH, T, (l0 + l1) / 2, cy, z - inward * T / 2, dark);
    if (r1 - r0 > 0.01) addBox(r1 - r0, wallH, T, (r0 + r1) / 2, cy, z - inward * T / 2, dark);
    // lintel above the door
    const doorH = d.doorHeight ?? 4.5;
    if (H > doorH) addBox(doorW, top - (fy + doorH), T, dx, (top + fy + doorH) / 2, z - inward * T / 2, dark);
    // glowing door frame
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, doorH, 0.12), trim);
      p.position.set(dx + (sx * doorW) / 2, fy + doorH / 2, z + inward * 0.06);
      g.add(p);
    }
    const lt = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.12, 0.12), trim);
    lt.position.set(dx, fy + doorH, z + inward * 0.06);
    g.add(lt);
  };
  endWall(zA, d.doorFront, -1);
  endWall(zB, d.doorBack, 1);

  // ceiling + light bars
  addBox(width + 2 * T, 0.6, len, cx, top + 0.3, (zA + zB) / 2, dark, false);
  const barGeo = new THREE.BoxGeometry(width * 0.55, 0.08, 0.35);
  for (let z = zA - 3; z > zB + 1; z -= 6) {
    const bar = new THREE.Mesh(barGeo, M.whiteGlow);
    bar.position.set(cx, top - 0.02, z);
    g.add(bar);
  }
  return null;
}

/** A plain neon/metal pillar for set dressing (solid). */
export function addColumn(level, d) {
  const [x, y0, z] = d.pos;
  const h = d.height ?? 8;
  const s = d.size ?? 1.2;
  const m = new THREE.Mesh(new RoundedBoxGeometry(s, h, s, 2, 0.08), M.metalDark);
  m.position.set(x, y0 + h / 2, z);
  m.castShadow = true;
  level.group.add(m);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(s * 1.04, 0.1, s * 1.04), trimMaterial(d.trim ?? 0x5a68ff));
  for (const y of [0.6, h - 0.6]) {
    const st = strip.clone();
    st.position.set(x, y0 + y, z);
    level.group.add(st);
  }
  level.world.addCollider(new Collider({ shape: "box", center: [x, y0 + h / 2, z], half: [s / 2, h / 2, s / 2] }));
  return null;
}

/**
 * Solid square tower (Level 3's "call stack"): panelled faces with
 * horizontal glowing bands every `band` metres (one per stack frame).
 * d: { center:[x,z], half, bottom, top, band }
 */
export function addTower(level, d) {
  const [cx, cz] = d.center;
  const hs = d.half;
  const h = d.top - d.bottom;
  const g = new THREE.Group();
  level.group.add(g);
  const body = new THREE.Mesh(new THREE.BoxGeometry(hs * 2, h, hs * 2), M.platformSide);
  body.position.set(cx, (d.top + d.bottom) / 2, cz);
  body.receiveShadow = true;
  body.castShadow = true;
  g.add(body);
  level.world.addCollider(new Collider({ shape: "box", center: body.position.toArray(), half: [hs, h / 2, hs], surface: "metal" }));
  const panel = wallPanelMaterial(hs * 2, h, d.panel ?? 0x9aa4ff);
  const faces = [[0, hs + 0.01, 0], [Math.PI, -hs - 0.01, 0], [Math.PI / 2, 0, hs + 0.01], [-Math.PI / 2, 0, -hs - 0.01]];
  for (const [ry, dz, dx] of faces) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(hs * 2, h), panel);
    f.position.set(cx + dx, body.position.y, cz + dz);
    f.rotation.y = ry;
    g.add(f);
  }
  // glowing "stack frame" bands
  const bandMat = trimMaterial(d.trim ?? 0x5a68ff);
  const bandGeo = new THREE.BoxGeometry(hs * 2 + 0.12, 0.1, hs * 2 + 0.12);
  for (let y = Math.ceil(Math.max(d.bottom, -10) / d.band) * d.band; y < d.top; y += d.band) {
    const b = new THREE.Mesh(bandGeo, bandMat);
    b.position.set(cx, y, cz);
    g.add(b);
  }
  return null;
}

export const DECOR = {
  room: addRoom,
  tower: addTower,
  column: addColumn,
  gear: addGear,
  pipe: addPipe,
  piston: addPiston,
  banner: addBanner,
  sign: addSign,
  label: addLabel,
  abyss: addAbyss,
  wall: addWall,
};
