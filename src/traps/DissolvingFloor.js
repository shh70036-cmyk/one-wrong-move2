// =====================================================================
// DissolvingFloor — a grid of tiles that get "freed" (deallocated)
// `delay` seconds after you step on them. They don't come back until
// you respawn. Memory leak, but backwards.
//
// config:
//   at:    [x, top, z] centre of the tiled area
//   size:  [w, h, d]  (w and d are split into `cell`-sized tiles)
//   cell:  tile size (default 2)
//   delay: seconds between stepping on a tile and it vanishing
//
// Telegraph: a tile you touch flashes magenta with a glitch flicker
// before it dissolves into particles.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap } from "./Trap.js";
import { Collider } from "../physics.js";
import { M, neonFloorMaterial } from "../materials.js";
import { BRAND } from "../config.js";

let warnMat = null;

export class DissolvingFloor extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { at: [0, 0, 0], size: [4, 0.6, 10], cell: 2, delay: 0.45, ...config });
    const [w, h, d] = c.size;
    const nx = Math.max(1, Math.round(w / c.cell)), nz = Math.max(1, Math.round(d / c.cell));
    const cw = w / nx, cd = d / nz;
    if (!warnMat) {
      warnMat = new THREE.MeshStandardMaterial({ color: 0x300838, emissive: BRAND.accent, emissiveIntensity: 2.2, metalness: 0.3, roughness: 0.4 });
      warnMat.userData.shared = true;
    }
    const top = neonFloorMaterial(cw, cd, level.def.mood?.neon ?? 0x4f5cff);
    this.normalMats = [M.platformSide, M.platformSide, top, M.platformSide, M.platformSide, M.platformSide];
    const geo = new RoundedBoxGeometry(cw - 0.08, h, cd - 0.08, 2, 0.04);
    this.tiles = [];
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const x = c.at[0] - w / 2 + cw * (ix + 0.5);
        const z = c.at[2] - d / 2 + cd * (iz + 0.5);
        const y = c.at[1] - h / 2;
        const mesh = new THREE.Mesh(geo, this.normalMats);
        mesh.position.set(x, y, z);
        mesh.receiveShadow = true;
        this.group.add(mesh);
        const col = this.addCollider(new Collider({ shape: "box", center: [x, y, z], half: [cw / 2, h / 2, cd / 2] }));
        this.tiles.push({ mesh, col, home: new THREE.Vector3(x, y, z), state: "idle", timer: 0 });
      }
    }
  }

  onRespawn() {
    for (const t of this.tiles) {
      t.state = "idle";
      t.timer = 0;
      t.col.enabled = true;
      t.mesh.visible = true;
      t.mesh.material = this.normalMats;
      t.mesh.position.copy(t.home);
      t.mesh.scale.set(1, 1, 1);
    }
  }

  update(t, dt, ctx) {
    if (!ctx) return;
    const ground = ctx.player.ground;
    for (const tile of this.tiles) {
      if (tile.state === "idle") {
        if (ground === tile.col) {
          tile.state = "warn";
          tile.timer = this.cfg.delay;
          ctx.audio.ratchet(tile.home, 2, 0.4);
        }
      } else if (tile.state === "warn") {
        tile.timer -= dt;
        const flick = Math.sin(t * 60) > 0;
        tile.mesh.material = flick ? warnMat : this.normalMats;
        tile.mesh.position.x = tile.home.x + (Math.random() - 0.5) * 0.04;
        if (tile.timer <= 0) {
          tile.state = "gone";
          tile.col.enabled = false;
          tile.mesh.material = warnMat;
          ctx.particles.burst(
            { x: tile.home.x, y: tile.home.y + 0.3, z: tile.home.z },
            { count: 22, color: 0xd040ff, intensity: 3, speed: 3, life: 0.7, spread: 1, jitter: 1.2, gravity: 6 },
          );
          ctx.audio.crumble(tile.home, 0.6);
        }
      } else if (tile.state === "gone" && tile.mesh.visible) {
        // glitch-shrink away
        const s = tile.mesh.scale.x - dt * 5;
        if (s <= 0.02) tile.mesh.visible = false;
        else {
          tile.mesh.scale.set(s, s, s);
          tile.mesh.position.y -= dt * 2;
        }
      }
    }
  }
}
