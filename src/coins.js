// =====================================================================
// coins.js — collectible SCC Byte Coins & high-value Overclock Coins.
// Abstract geometric data tokens (no characters), shared geometries and
// materials for minimal draw overhead, with checkpoint banking.
// =====================================================================
import * as THREE from "three";

let _shared = null;
function sharedAssets() {
  if (_shared) return _shared;

  const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 6);
  coinGeo.rotateX(Math.PI / 2);
  coinGeo.userData.shared = true;

  const coreGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.115, 6);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.userData.shared = true;

  const superCoreGeo = new THREE.OctahedronGeometry(0.32, 0);
  superCoreGeo.userData.shared = true;

  const superRingGeo = new THREE.TorusGeometry(0.46, 0.045, 6, 18);
  superRingGeo.userData.shared = true;

  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffc83d,
    emissive: 0xffa800,
    emissiveIntensity: 1.25,
    metalness: 0.78,
    roughness: 0.22,
  });
  coinMat.userData.shared = true;

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x62e8ff,
    emissive: 0x1fc8ff,
    emissiveIntensity: 1.6,
    metalness: 0.4,
    roughness: 0.2,
  });
  coreMat.userData.shared = true;

  const superCoreMat = new THREE.MeshStandardMaterial({
    color: 0xff6bff,
    emissive: 0xd317db,
    emissiveIntensity: 1.9,
    metalness: 0.65,
    roughness: 0.15,
  });
  superCoreMat.userData.shared = true;

  const superRingMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffb800,
    emissiveIntensity: 1.7,
    metalness: 0.85,
    roughness: 0.18,
  });
  superRingMat.userData.shared = true;

  _shared = { coinGeo, coreGeo, superCoreGeo, superRingGeo, coinMat, coreMat, superCoreMat, superRingMat };
  return _shared;
}

/** Generate well-spaced coins automatically for levels without an explicit `coins` list. */
function autoGenerateCoins(def) {
  const out = [];
  const spawn = def.spawn?.pos || [0, 0, 0];
  const goal = def.goal?.pos || [9999, 9999, 9999];
  const near = (x, y, z, p, d) => {
    const dx = x - p[0], dy = y - p[1], dz = z - p[2];
    return dx * dx + dy * dy + dz * dz < d * d;
  };

  const candidates = [];
  for (const p of def.platforms || []) {
    if (p.type === "metal" || p.type === "hazard") continue;
    const [w, h, dd] = p.size;
    if (h > 3.5 || w < 1.2 || dd < 1.2) continue;
    const cx = p.at ? p.at[0] : p.pos[0];
    const topY = p.at ? p.at[1] : p.pos[1] + h / 2;
    const cz = p.at ? p.at[2] : p.pos[2];

    const alongZ = dd >= w;
    const span = alongZ ? dd : w;
    const count = span >= 12 ? 3 : span >= 6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : (i / (count - 1) - 0.5) * 0.68;
      const x = alongZ ? cx : cx + frac * span;
      const z = alongZ ? cz + frac * span : cz;
      const y = topY + 1.15;
      if (near(x, y, z, spawn, 3.8) || near(x, y, z, goal, 4.0)) continue;
      // Avoid stacking too close to an existing candidate
      if (candidates.some((c) => near(x, y, z, c.pos, 3.2))) continue;
      candidates.push({ pos: [x, y, z], value: 1, risky: !!p.dangerEdges || (w <= 3 && dd <= 3) });
    }
  }

  // Cap at 22 coins evenly sampled across the stage
  const maxCoins = 22;
  const step = candidates.length > maxCoins ? candidates.length / maxCoins : 1;
  for (let i = 0; i < Math.min(maxCoins, candidates.length); i++) {
    const c = candidates[Math.floor(i * step)];
    out.push({ pos: c.pos, value: 1, _risky: c.risky });
  }

  // Promote up to 3 risky/late coins to 5× Overclock Coins
  let promoted = 0;
  for (let i = out.length - 1; i >= 0 && promoted < 3; i -= Math.max(2, Math.floor(out.length / 4))) {
    if (out[i]._risky || i > out.length * 0.4) {
      out[i].value = 5;
      out[i].pos[1] += 0.35;
      promoted++;
    }
  }
  return out;
}

export class CoinManager {
  constructor(level) {
    this.level = level;
    this.group = new THREE.Group();
    this.group.name = "coins";
    this.items = [];
    this.totalCount = 0;
    this.totalValue = 0;
    this.collectedCount = 0;
    this.collectedValue = 0;

    const list = level.def.coins && level.def.coins.length > 0
      ? level.def.coins
      : autoGenerateCoins(level.def);

    const A = sharedAssets();
    list.forEach((cfg, idx) => {
      const value = cfg.value || 1;
      const isSuper = value >= 5;
      const root = new THREE.Group();
      root.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);

      if (isSuper) {
        const core = new THREE.Mesh(A.superCoreGeo, A.superCoreMat);
        const ring = new THREE.Mesh(A.superRingGeo, A.superRingMat);
        ring.rotation.x = Math.PI * 0.35;
        root.add(core, ring);
        root.userData.ring = ring;
      } else {
        const outer = new THREE.Mesh(A.coinGeo, A.coinMat);
        const inner = new THREE.Mesh(A.coreGeo, A.coreMat);
        root.add(outer, inner);
      }

      this.group.add(root);
      this.items.push({
        mesh: root,
        baseX: cfg.pos[0],
        baseY: cfg.pos[1],
        baseZ: cfg.pos[2],
        value,
        isSuper,
        phase: idx * 0.65,
        collected: false,
        banked: false,
        popTimer: 0,
      });
      this.totalCount += 1;
      this.totalValue += value;
    });

    level.group.add(this.group);
  }

  /** Check player pickup against all uncollected coins. */
  collect(playerPos, playerHeight = 1.8) {
    const px = playerPos.x;
    const py = playerPos.y + playerHeight * 0.52;
    const pz = playerPos.z;
    const picked = [];

    for (const c of this.items) {
      if (c.collected) continue;
      const dx = px - c.baseX;
      const dy = py - c.baseY;
      const dz = pz - c.baseZ;
      const r = c.isSuper ? 1.45 : 1.22;
      if (dx * dx + dy * dy + dz * dz <= r * r) {
        c.collected = true;
        c.popTimer = 0.16;
        this.collectedCount += 1;
        this.collectedValue += c.value;
        picked.push({
          pos: { x: c.baseX, y: c.baseY, z: c.baseZ },
          value: c.value,
          isSuper: c.isSuper,
        });
      }
    }
    return picked;
  }

  /** Render-rate spin, bob, and pickup pop-out animation. */
  animate(t, dt) {
    for (const c of this.items) {
      if (c.collected) {
        if (c.popTimer > 0) {
          c.popTimer = Math.max(0, c.popTimer - dt);
          const s = c.popTimer / 0.16;
          c.mesh.scale.setScalar(0.15 + s * 1.15);
          c.mesh.position.y += dt * 3.8;
          c.mesh.rotation.y += dt * 14;
          if (c.popTimer === 0) c.mesh.visible = false;
        }
        continue;
      }
      const speed = c.isSuper ? 2.9 : 2.2;
      c.mesh.rotation.y = t * speed + c.phase;
      c.mesh.position.y = c.baseY + Math.sin(t * 3.0 + c.phase) * 0.14;
      if (c.isSuper && c.mesh.userData.ring) {
        c.mesh.userData.ring.rotation.z = t * 2.4 + c.phase;
      }
    }
  }

  /** Lock currently collected coins so respawning keeps them. */
  bankCheckpoint() {
    for (const c of this.items) {
      if (c.collected) c.banked = true;
    }
  }

  /** Restore unbanked coins after a death/respawn. */
  onRespawn() {
    let count = 0;
    let value = 0;
    for (const c of this.items) {
      if (c.collected && !c.banked) {
        c.collected = false;
        c.popTimer = 0;
        c.mesh.visible = true;
        c.mesh.scale.setScalar(1);
        c.mesh.position.set(c.baseX, c.baseY, c.baseZ);
      }
      if (c.collected) {
        count += 1;
        value += c.value;
      }
    }
    this.collectedCount = count;
    this.collectedValue = value;
  }

  /** Full reset for stage restart. */
  resetAll() {
    for (const c of this.items) {
      c.collected = false;
      c.banked = false;
      c.popTimer = 0;
      c.mesh.visible = true;
      c.mesh.scale.setScalar(1);
      c.mesh.position.set(c.baseX, c.baseY, c.baseZ);
    }
    this.collectedCount = 0;
    this.collectedValue = 0;
  }

  dispose() {
    this.group.removeFromParent();
  }
}
