// =====================================================================
// CollapsingPlatform — "@deprecated" panel: shakes, then falls `delay`
// seconds after you step on it, and rebuilds itself later.
//
// config:
//   at:      [x, top, z] centre of the top surface
//   size:    [w, h, d]
//   delay:   seconds between first contact and collapse (default 0.6)
//   respawn: seconds until it comes back
//
// Readable: distinct cracked violet-outlined panel + "@deprecated" tag,
// rattles and flashes the moment you land on it.
// =====================================================================
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Trap } from "./Trap.js";
import { Collider } from "../physics.js";
import { M, crackedMaterial } from "../materials.js";
import { PLAYER } from "../config.js";

export class CollapsingPlatform extends Trap {
  constructor(level, config) {
    super(level, config);
    const c = (this.cfg = { at: [0, 0, 0], size: [3, 0.6, 3], delay: 0.6, respawn: 3, ...config });
    const [w, h, d] = c.size;
    this.home = new THREE.Vector3(c.at[0], c.at[1] - h / 2, c.at[2]);
    this.mat = crackedMaterial();
    const mats = [M.platformSide, M.platformSide, this.mat, M.platformSide, M.platformSide, M.platformSide];
    this.mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.06), mats);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.position.copy(this.home);
    this.group.add(this.mesh);
    this.col = this.addCollider(new Collider({ shape: "box", center: this.home.toArray(), half: [w / 2, h / 2, d / 2] }));
    this.reset();
  }

  reset() {
    this.state = "idle";
    this.timer = 0;
    this.fallVel = 0;
    this.col.enabled = true;
    this.mesh.visible = true;
    this.mesh.position.copy(this.home);
    this.mesh.rotation.set(0, 0, 0);
    this.mat.emissiveIntensity = 0.15;
  }

  onRespawn() {
    this.reset();
  }

  update(t, dt, ctx) {
    if (!ctx) return; // static on the title screen
    switch (this.state) {
      case "idle":
        if (ctx.player.ground === this.col) {
          this.state = "shaking";
          this.timer = this.cfg.delay;
          ctx.audio.ratchet(this.home, 4, 0.7);
        }
        break;
      case "shaking": {
        this.timer -= dt;
        const k = 1 - this.timer / this.cfg.delay;
        const a = 0.03 + 0.05 * k;
        this.mesh.position.set(this.home.x + (Math.random() - 0.5) * a, this.home.y + (Math.random() - 0.5) * a * 0.5, this.home.z + (Math.random() - 0.5) * a);
        this.mat.emissiveIntensity = 0.15 + 1.6 * k * (0.5 + 0.5 * Math.sin(t * 50));
        if (this.timer <= 0) {
          this.state = "falling";
          this.timer = this.cfg.respawn;
          this.col.enabled = false;
          ctx.audio.crumble(this.home, 1);
          ctx.particles.burst({ x: this.home.x, y: this.home.y + 0.3, z: this.home.z }, { count: 30, color: 0xb070ff, intensity: 2, speed: 4, life: 0.8, spread: 1 });
        }
        break;
      }
      case "falling":
        this.timer -= dt;
        this.fallVel += 25 * dt;
        this.mesh.position.y -= this.fallVel * dt;
        this.mesh.rotation.x += dt * 0.6;
        this.mesh.rotation.z += dt * 0.4;
        if (this.mesh.position.y < this.home.y - 40) this.mesh.visible = false;
        if (this.timer <= 0) {
          // don't rebuild inside the player
          const p = ctx.player.pos, [w, , d] = this.cfg.size;
          const inside = Math.abs(p.x - this.home.x) < w / 2 + PLAYER.radius && Math.abs(p.z - this.home.z) < d / 2 + PLAYER.radius
            && p.y < this.home.y + 2 && p.y > this.home.y - 2;
          if (!inside) {
            this.reset();
            ctx.audio.hiss(this.home, 0.3, 0.5);
          } else this.timer = 0.5;
        }
        break;
    }
  }
}
