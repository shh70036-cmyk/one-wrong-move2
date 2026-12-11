// =====================================================================
// Trap.js — base class + shared timing helpers for every trap/machine.
//
// Contract:
//   constructor(level, config)  build meshes, register colliders/killers
//   update(t, dt, ctx)          deterministic in global time t (never random)
//                               ctx = { player, audio, rig, particles } or
//                               null on the title screen (silent preview)
//   onRespawn()                 optional: reset stateful traps
//   dispose()                   optional: stop sound loops
//
// FAIRNESS RULE: timing is a pure function of time + config.offset, and
// every lethal strike is preceded by a WARN phase (glow ramp, sound, shake).
// =====================================================================
import * as THREE from "three";

/** Normalised cycle position 0..1 at time t. */
export function cycle(t, period, offset = 0) {
  return (((t / period + offset) % 1) + 1) % 1;
}

const smooth = (k) => k * k * (3 - 2 * k);

/**
 * Generic strike timeline in SECONDS:
 *   rest → warn → strike → hold → release   (rest takes the remainder)
 * Returns { phase, k (0..1 inside phase), ext (0..1 extension) }.
 */
export function strikeTimeline(t, period, offset, tm) {
  const u = cycle(t, period, offset) * period; // seconds into the cycle
  const rest = Math.max(0, period - tm.warn - tm.strike - tm.hold - tm.release);
  let s = u;
  if (s < rest) return { phase: "rest", k: s / Math.max(rest, 1e-6), ext: 0 };
  s -= rest;
  if (s < tm.warn) return { phase: "warn", k: s / tm.warn, ext: 0 };
  s -= tm.warn;
  if (s < tm.strike) {
    const k = s / tm.strike;
    return { phase: "strike", k, ext: k * k }; // accelerating slam
  }
  s -= tm.strike;
  if (s < tm.hold) return { phase: "hold", k: s / tm.hold, ext: 1 };
  s -= tm.hold;
  const k = Math.min(1, s / tm.release);
  return { phase: "release", k, ext: 1 - smooth(k) };
}

export class Trap {
  constructor(level, config = {}) {
    this.level = level;
    this.config = config;
    this.group = new THREE.Group();
    this.group.name = this.constructor.name;
    this.killers = [];
    this.colliders = [];
    this._phase = null;
    level.group.add(this.group);
  }

  /** Register a lethal hitbox with the world. */
  addKiller(k) {
    this.killers.push(k);
    this.level.world.addKiller(k);
    return k;
  }

  addCollider(c) {
    this.colliders.push(c);
    this.level.world.addCollider(c);
    return c;
  }

  /** Returns the new phase name if it changed since last call, else null. */
  phaseChange(phase) {
    if (phase === this._phase) return null;
    const first = this._phase === null;
    this._phase = phase;
    return first ? null : phase;
  }

  update(/* t, dt, ctx */) {}

  onRespawn() {}

  dispose() {}
}
