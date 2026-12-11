// =====================================================================
// audio.js — 100% procedural Web Audio sound effects.
//
// RULE: NO MUSIC. Every sound here is built from filtered NOISE and
// short transients (clanks, hiss, thuds, clicks, whooshes). No melodies,
// no chords, no tuned notes, no jingles. Metallic sounds use inharmonic
// (non-musical) resonance ratios on noise so they never read as a "note".
//
// The AudioContext is only created after the first user gesture
// (browser autoplay policy) — every call before that is a silent no-op.
// =====================================================================

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
    this.ambience = null;
    this._stepFlip = 0;
    this._thudTimer = 3;
  }

  /** Create the context. Call from a user gesture handler. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return; // no audio support — game still works
    try {
      this.ctx = new AC();
    } catch {
      this.ctx = null;
      return;
    }
    const ctx = this.ctx;

    // master -> soft limiter -> speakers
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    this.master.connect(limiter).connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = 0.55;
    this.ambBus.connect(this.master);

    // Pre-baked noise buffers.
    this.white = this._makeNoise("white", 2);
    this.brown = this._makeNoise("brown", 4);

    // Bit-crush curve used for the "glitch" death sound.
    this.crushCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      this.crushCurve[i] = Math.round(x * 4) / 4;
    }
  }

  get ready() {
    return !!this.ctx && this.ctx.state === "running";
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  /** Duck everything (pause menu) without stopping. */
  setPaused(p) {
    if (!this.ctx) return;
    this.sfxBus.gain.setTargetAtTime(p ? 0.0 : 1.0, this.ctx.currentTime, 0.05);
    this.ambBus.gain.setTargetAtTime(p ? 0.15 : 0.55, this.ctx.currentTime, 0.1);
  }

  // ------------------------------------------------------------------
  // building blocks
  // ------------------------------------------------------------------
  _makeNoise(type, seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === "brown") {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  /** A noise source routed through an optional filter + envelope gain. */
  _noise({ buffer, filter = "bandpass", freq = 1000, q = 1, gain = 0.5, attack = 0.002, decay = 0.2, out, when = 0, rate = 1 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = buffer || this.white;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    src.connect(f).connect(g).connect(out || this.sfxBus);
    // random offset so repeated sounds never phase identically
    const offset = Math.random() * (src.buffer.duration - attack - decay - 0.05);
    src.start(t, Math.max(0, offset));
    src.stop(t + attack + decay + 0.05);
    return { src, filter: f, gain: g, t };
  }

  /** Positional output node at world position (x,y,z). */
  _panner(pos) {
    const p = this.ctx.createPanner();
    p.panningModel = "equalpower";
    p.distanceModel = "inverse";
    p.refDistance = 4;
    p.rolloffFactor = 1.3;
    p.maxDistance = 120;
    if (p.positionX) {
      p.positionX.value = pos.x;
      p.positionY.value = pos.y;
      p.positionZ.value = pos.z;
    } else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(this.sfxBus);
    return p;
  }

  /** Update the listener from the camera each frame. */
  setListener(pos, fwd) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      const t = this.ctx.currentTime;
      l.positionX.setTargetAtTime(pos.x, t, 0.02);
      l.positionY.setTargetAtTime(pos.y, t, 0.02);
      l.positionZ.setTargetAtTime(pos.z, t, 0.02);
      l.forwardX.setTargetAtTime(fwd.x, t, 0.02);
      l.forwardY.setTargetAtTime(fwd.y, t, 0.02);
      l.forwardZ.setTargetAtTime(fwd.z, t, 0.02);
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }

  // ------------------------------------------------------------------
  // UI
  // ------------------------------------------------------------------
  uiHover() {
    if (!this.ready) return;
    this._noise({ filter: "highpass", freq: 5000, gain: 0.05, decay: 0.02 });
  }

  uiClick() {
    if (!this.ready) return;
    this._noise({ filter: "bandpass", freq: 2500, q: 2, gain: 0.22, decay: 0.035 });
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 300, gain: 0.35, decay: 0.06 });
  }

  // ------------------------------------------------------------------
  // Player
  // ------------------------------------------------------------------
  footstep(intensity = 1) {
    if (!this.ready) return;
    this._stepFlip ^= 1;
    // metal-grating footstep: low scuff + short gritty tick
    this._noise({ buffer: this.brown, filter: "lowpass", freq: this._stepFlip ? 260 : 220, gain: 0.5 * intensity, decay: 0.09 });
    this._noise({ filter: "bandpass", freq: this._stepFlip ? 1900 : 2300, q: 1.5, gain: 0.07 * intensity, decay: 0.045 });
  }

  jump() {
    if (!this.ready) return;
    const n = this._noise({ filter: "bandpass", freq: 600, q: 0.8, gain: 0.12, attack: 0.01, decay: 0.18 });
    n.filter.frequency.exponentialRampToValueAtTime(1800, n.t + 0.15);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 200, gain: 0.25, decay: 0.07 });
  }

  /** Slide: metal-on-metal scrape (filtered noise). */
  slide() {
    if (!this.ready) return;
    const n = this._noise({ filter: "bandpass", freq: 1400, q: 0.9, gain: 0.3, attack: 0.02, decay: 0.7 });
    n.filter.frequency.exponentialRampToValueAtTime(600, n.t + 0.7);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 250, gain: 0.4, attack: 0.02, decay: 0.6 });
  }

  /** Data flood: low digital rumble + crackle when it rises close. */
  floodPulse(strength = 1) {
    if (!this.ready) return;
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 90, gain: 0.5 * strength, attack: 0.1, decay: 0.8 });
    for (let i = 0; i < 4; i++) {
      this._noise({ filter: "highpass", freq: 5000, gain: 0.08 * strength, decay: 0.01, when: Math.random() * 0.5 });
    }
  }

  land(strength = 1) {
    if (!this.ready) return;
    const s = Math.min(1.5, strength);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 160, gain: 0.7 * s, decay: 0.16 + 0.1 * s });
    this._noise({ filter: "bandpass", freq: 1400, q: 1, gain: 0.08 * s, decay: 0.06 });
  }

  /** Phase Dash: crisp pneumatic air-surge whoosh (filtered noise only, zero oscillators). */
  dash() {
    if (!this.ready) return;
    const n = this._noise({ filter: "bandpass", freq: 900, q: 1.2, gain: 0.34, attack: 0.006, decay: 0.19 });
    n.filter.frequency.exponentialRampToValueAtTime(2800, n.t + 0.14);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 240, gain: 0.42, attack: 0.005, decay: 0.12 });
  }

  /** Byte Coin pickup: crisp metallic transient click-shimmer (100% filtered noise, no tuned notes). */
  coin(streak = 1, superCoin = false) {
    if (!this.ready) return;
    const lift = Math.min(streak, 8) * 180;
    this._noise({ filter: "bandpass", freq: 2600 + lift, q: 4.5, gain: superCoin ? 0.34 : 0.22, attack: 0.002, decay: superCoin ? 0.14 : 0.075 });
    this._noise({ filter: "highpass", freq: 4400 + lift, gain: superCoin ? 0.22 : 0.12, attack: 0.002, decay: superCoin ? 0.18 : 0.09, when: 0.025 });
    if (superCoin) {
      this._noise({ buffer: this.brown, filter: "lowpass", freq: 320, gain: 0.36, attack: 0.004, decay: 0.12 });
    }
  }

  // ------------------------------------------------------------------
  // Machines (positional)
  // ------------------------------------------------------------------
  /** Heavy metal impact — inharmonic resonances on noise (not a note). */
  clank(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    const s = Math.min(1.5, strength);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 220, gain: 0.9 * s, decay: 0.3, out });
    // inharmonic ratios (1 : 2.31 : 3.89 : 5.17) => metallic, not musical
    [470, 1086, 1828, 2430].forEach((f, i) =>
      // moderate Q keeps it a noisy "clank", never a ringing pitch
      this._noise({ filter: "bandpass", freq: f * (0.95 + Math.random() * 0.1), q: 7, gain: 0.6 * s / (i + 1), decay: 0.12 + 0.1 / (i + 1), out }),
    );
  }

  /** Air whoosh of a big swinging object. */
  whoosh(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    const n = this._noise({ filter: "bandpass", freq: 300, q: 1.2, gain: 0.55 * strength, attack: 0.12, decay: 0.35, out });
    n.filter.frequency.exponentialRampToValueAtTime(1400, n.t + 0.14);
    n.filter.frequency.exponentialRampToValueAtTime(350, n.t + 0.45);
  }

  /** Telegraph: mechanical ratchet clicks (warns that a trap is about to strike). */
  ratchet(pos, count = 4, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    for (let i = 0; i < count; i++) {
      this._noise({ filter: "highpass", freq: 2500, gain: 0.35 * strength, decay: 0.012, when: i * 0.045, out });
      this._noise({ filter: "bandpass", freq: 900, q: 3, gain: 0.2 * strength, decay: 0.02, when: i * 0.045, out });
    }
  }

  /** Hydraulic / steam hiss. */
  hiss(pos, duration = 0.5, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    this._noise({ filter: "highpass", freq: 3500, gain: 0.25 * strength, attack: 0.02, decay: duration, out });
  }

  /** Drill spin-up: rising band-noise grind (no tuned pitch). */
  drill(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    const n = this._noise({ filter: "bandpass", freq: 1200, q: 2.5, gain: 0.4 * strength, attack: 0.05, decay: 0.45, out });
    n.filter.frequency.exponentialRampToValueAtTime(4200, n.t + 0.35);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 400, gain: 0.35 * strength, attack: 0.02, decay: 0.4, out });
  }

  /** Hydraulic press slam: big thud + metal clank. */
  slam(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 110, gain: 1.2 * strength, decay: 0.55, out });
    this.clank(pos, 1.1 * strength);
  }

  /** Electrical crackle (lasers switching on). */
  zap(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    for (let i = 0; i < 5; i++) {
      this._noise({ filter: "highpass", freq: 3000 + Math.random() * 3000, gain: 0.25 * strength, decay: 0.015, when: i * 0.025 + Math.random() * 0.02, out });
    }
    this._noise({ filter: "bandpass", freq: 2000, q: 0.7, gain: 0.15 * strength, decay: 0.12, out });
  }

  /** Flame jet roar. */
  roar(pos, duration = 0.9, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 700, gain: 0.9 * strength, attack: 0.04, decay: duration, out });
    this._noise({ filter: "bandpass", freq: 1500, q: 0.6, gain: 0.3 * strength, attack: 0.03, decay: duration * 0.8, out });
  }

  /** Crumbling / collapsing panel. */
  crumble(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    for (let i = 0; i < 6; i++) {
      this._noise({ filter: "bandpass", freq: 600 + Math.random() * 1800, q: 2, gain: 0.3 * strength, decay: 0.05, when: i * 0.06 + Math.random() * 0.03, out });
    }
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 180, gain: 0.5 * strength, decay: 0.3, when: 0.1, out });
  }

  /** Pneumatic push (piston knock). */
  push(pos, strength = 1) {
    if (!this.ready) return;
    const out = pos ? this._panner(pos) : this.sfxBus;
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 160, gain: 0.9 * strength, decay: 0.25, out });
    this._noise({ filter: "highpass", freq: 3000, gain: 0.2 * strength, attack: 0.01, decay: 0.3, out });
  }

  /**
   * Continuous positional loop (saw buzz, laser crackle, belt rumble).
   * Returns a handle { setPosition(v), setGain(g), stop() } or null.
   */
  loop(kind, pos) {
    if (!this.ready) return null;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = kind === "belt" ? this.brown : this.white;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    if (kind === "saw") {
      f.type = "bandpass"; f.frequency.value = 2600; f.Q.value = 1.1; g.gain.value = 0.22;
    } else if (kind === "laser") {
      f.type = "highpass"; f.frequency.value = 5000; g.gain.value = 0.05;
    } else {
      f.type = "lowpass"; f.frequency.value = 260; g.gain.value = 0.3;
    }
    const p = this._panner(pos);
    src.connect(f).connect(g).connect(p);
    src.start(0, Math.random() * 1.5);
    let stopped = false;
    return {
      setPosition: (v) => {
        if (p.positionX) {
          p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z;
        } else p.setPosition(v.x, v.y, v.z);
      },
      setGain: (v) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.05),
      stop: () => {
        if (stopped) return;
        stopped = true;
        try { src.stop(); } catch { /* already stopped */ }
        p.disconnect();
      },
    };
  }

  // ------------------------------------------------------------------
  // Game events
  // ------------------------------------------------------------------
  /** Checkpoint: electrical zap + crackle + latch thunk. No chime. */
  checkpoint() {
    if (!this.ready) return;
    const z = this._noise({ filter: "bandpass", freq: 800, q: 0.7, gain: 0.35, attack: 0.005, decay: 0.35 });
    z.filter.frequency.exponentialRampToValueAtTime(6000, z.t + 0.25);
    for (let i = 0; i < 7; i++) {
      this._noise({ filter: "highpass", freq: 4000, gain: 0.18, decay: 0.01, when: 0.03 + i * 0.03 + Math.random() * 0.02 });
    }
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 180, gain: 0.6, decay: 0.2, when: 0.02 });
    this.hiss(null, 0.6, 0.6);
  }

  /** Death: digital glitch — bit-crushed noise stutter + power-down thud. */
  death() {
    if (!this.ready) return;
    const ctx = this.ctx;
    const crush = ctx.createWaveShaper();
    crush.curve = this.crushCurve;
    const g = ctx.createGain();
    g.gain.value = 0.6;
    crush.connect(g).connect(this.sfxBus);
    for (let i = 0; i < 9; i++) {
      this._noise({
        filter: "bandpass",
        freq: 300 + Math.random() * 3500,
        q: 0.8,
        gain: 0.5,
        decay: 0.03 + Math.random() * 0.04,
        when: i * 0.045,
        out: crush,
        rate: 0.3 + Math.random(),
      });
    }
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 120, gain: 0.9, decay: 0.5 });
  }

  /** Respawn: quick static fizz in. */
  respawn() {
    if (!this.ready) return;
    const n = this._noise({ filter: "bandpass", freq: 5000, q: 0.8, gain: 0.15, attack: 0.15, decay: 0.08 });
    n.filter.frequency.exponentialRampToValueAtTime(900, n.t + 0.2);
  }

  /** Level complete: big hydraulic release + heavy latch. */
  commit() {
    if (!this.ready) return;
    this.hiss(null, 1.2, 1);
    this.clank(null, 1.2);
    this._noise({ buffer: this.brown, filter: "lowpass", freq: 90, gain: 1, decay: 0.9, when: 0.05 });
  }

  // ------------------------------------------------------------------
  // Ambience: factory rumble, air hiss, electrical hum, distant thuds.
  // ------------------------------------------------------------------
  startAmbience() {
    if (!this.ctx || this.ambience) return;
    const ctx = this.ctx;
    const nodes = [];

    // Low machine rumble (brown noise, slowly breathing)
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.brown;
    rumble.loop = true;
    const rf = ctx.createBiquadFilter();
    rf.type = "lowpass";
    rf.frequency.value = 140;
    const rg = ctx.createGain();
    rg.gain.value = 0.35;
    rumble.connect(rf).connect(rg).connect(this.ambBus);
    rumble.start();
    nodes.push(rumble);

    // Airy ventilation hiss / wind
    const air = ctx.createBufferSource();
    air.buffer = this.white;
    air.loop = true;
    const af = ctx.createBiquadFilter();
    af.type = "bandpass";
    af.frequency.value = 900;
    af.Q.value = 0.4;
    const ag = ctx.createGain();
    ag.gain.value = 0.03;
    air.connect(af).connect(ag).connect(this.ambBus);
    air.start();
    nodes.push(air);
    // slow "breathing" of rumble + wind is driven from update() in plain JS
    // (no oscillator nodes anywhere in the game)
    this._ambMod = { rg, af, t: 0 };

    // Electrical hum: band-limited noise buzz (no oscillator => no tuned tone).
    const hum = ctx.createBufferSource();
    hum.buffer = this.white;
    hum.loop = true;
    const hf = ctx.createBiquadFilter();
    hf.type = "bandpass";
    hf.frequency.value = 120;
    hf.Q.value = 1.5;
    const hg = ctx.createGain();
    hg.gain.value = 0.05;
    hum.connect(hf).connect(hg).connect(this.ambBus);
    hum.start();
    nodes.push(hum);

    this.ambience = nodes;
  }

  stopAmbience() {
    if (!this.ambience) return;
    this.ambience.forEach((n) => {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    });
    this.ambience = null;
    this._ambMod = null;
  }

  /** Called every frame: distant irregular machinery thuds. */
  update(dt) {
    if (!this.ready || !this.ambience) return;
    const m = this._ambMod;
    if (m) {
      m.t += dt;
      const now = this.ctx.currentTime;
      m.rg.gain.setTargetAtTime(0.35 + 0.12 * Math.sin(m.t * 0.44), now, 0.3);
      m.af.frequency.setTargetAtTime(900 + 400 * Math.sin(m.t * 0.69), now, 0.3);
    }
    this._thudTimer -= dt;
    if (this._thudTimer <= 0) {
      this._thudTimer = 2.5 + Math.random() * 4;
      const out = this.ambBus;
      this._noise({ buffer: this.brown, filter: "lowpass", freq: 90 + Math.random() * 60, gain: 0.35, decay: 0.6, out });
      if (Math.random() < 0.5) this._noise({ filter: "highpass", freq: 3000, gain: 0.03, attack: 0.05, decay: 0.8, out, when: 0.1 });
    }
  }
}

export const audio = new AudioEngine();
