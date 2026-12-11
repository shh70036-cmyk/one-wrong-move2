// =====================================================================
// RisingHazard — the glowing "data flood" (Level 4: Memory Leak).
// A sea of leaked memory rises at a steady rate. Touch it = dead.
//
// config:
//   below: how far under the respawn point it starts (m)
//   rates: rise speed (m/s) per segment: index 0 = from spawn,
//          index n = from checkpoint n
//   grace: seconds before it starts rising after a (re)spawn
//
// FAIR: deterministic — always restarts `below` metres under your
// respawn point with a grace period, and rises at a constant, visible
// rate (a glowing surface + depth gauge on the HUD).
// =====================================================================
import * as THREE from "three";
import { Trap } from "./Trap.js";
import { BRAND } from "../config.js";

function floodTexture() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, S, S);
  g.font = "700 22px 'JetBrains Mono', monospace";
  // deterministic pseudo-random hex/binary rain (it's leaked memory)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 18; y < S; y += 26) {
    for (let x = 4; x < S; x += 30) {
      const v = rnd();
      g.fillStyle = v > 0.85 ? "#ffffff" : v > 0.5 ? "#ff6bff" : "#7a2bd6";
      g.globalAlpha = 0.35 + rnd() * 0.65;
      g.fillText(v > 0.7 ? "0x" + Math.floor(rnd() * 255).toString(16).toUpperCase() : rnd() > 0.5 ? "1" : "0", x, y);
    }
  }
  g.globalAlpha = 1;
  g.strokeStyle = "#ff8bff";
  g.lineWidth = 2;
  g.strokeRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60, 60);
  t.anisotropy = 8;
  return t;
}

export class RisingHazard extends Trap {
  constructor(level, config) {
    super(level, config);
    this.cfg = { below: 3.5, rates: [0.25], grace: 1.5, titleY: -6, ...config };
    this.tex = floodTexture();
    this.surfMat = new THREE.MeshBasicMaterial({
      map: this.tex, color: new THREE.Color(BRAND.accent).multiplyScalar(1.6), transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), this.surfMat);
    this.surface.rotation.x = -Math.PI / 2;
    this.group.add(this.surface);
    // opaque body below the surface so it reads as a volume
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(600, 60, 600),
      new THREE.MeshBasicMaterial({ color: 0x2a0638, fog: true }),
    );
    body.position.y = -30.05;
    this.group.add(body);

    this.y = this.cfg.titleY;
    this.base = this.cfg.titleY;
    this.t0 = 0;
    this.rate = this.cfg.rates[0];
    this.started = false;
    this._pulse = 0;

    const self = this;
    this.addKiller({
      enabled: true,
      hitsCapsule(cap) {
        return self.started && cap.samples[0].y - cap.radius < self.y - 0.05;
      },
    });
    this.place();
  }

  place() {
    this.group.position.y = this.y;
  }

  /** Reset relative to where the player respawns (called by Level.onRespawn). */
  onRespawn(ctx) {
    if (!ctx) return;
    // optional: the flood only exists from checkpoint `startCp` onward
    if (this.cfg.startCp != null && ctx.cpIndex < this.cfg.startCp) {
      this.started = false;
      this.y = this.cfg.titleY;
      this.place();
      return;
    }
    this.base = ctx.player.pos.y - this.cfg.below;
    this.t0 = ctx.time + this.cfg.grace;
    const rates = this.cfg.rates;
    this.rate = rates[Math.min(rates.length - 1, ctx.cpIndex + 1)];
    this.started = true;
    this.y = this.base;
    this.place();
  }

  /** Metres between the flood surface and the player's feet (for the HUD). */
  gap(player) {
    return this.started ? player.pos.y - this.y : null;
  }

  update(t, dt, ctx) {
    this.tex.offset.x = t * 0.02;
    this.tex.offset.y = t * 0.035;
    this.surfMat.opacity = 0.85 + Math.sin(t * 3) * 0.1;
    // reaching the start checkpoint releases the flood
    if (ctx && !this.started && this.cfg.startCp != null && ctx.cpIndex >= this.cfg.startCp) {
      this.onRespawn({ player: ctx.player, time: t, cpIndex: ctx.cpIndex });
    }
    if (!ctx || !this.started) {
      this.y = this.cfg.titleY + Math.sin(t * 0.3) * 0.3;
      this.place();
      return;
    }
    this.y = this.base + Math.max(0, t - this.t0) * this.rate;
    this.place();
    // ominous pulse when it gets close
    const gap = this.gap(ctx.player) ?? 99;
    this._pulse -= dt;
    if (gap < 4 && this._pulse <= 0) {
      this._pulse = 0.4 + gap * 0.3;
      ctx.audio.floodPulse(Math.min(1, 1.2 - gap / 4));
      if (gap < 2) ctx.rig.addTrauma(0.08);
    }
  }
}
