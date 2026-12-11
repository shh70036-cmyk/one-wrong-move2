// =====================================================================
// ONE WRONG MOVE — config.js
// Brand identity, tuning constants and UI text. Everything tweakable
// lives here so the rest of the code stays data-driven.
// =====================================================================

// ---------------------------------------------------------------------
// Death messages — add more lines freely (JSON-like array).
// ---------------------------------------------------------------------
export const DEATH_MESSAGES = [
  "Build failed.",
  "Segmentation fault.",
  "It worked on my machine.",
  "Uncaught Exception: player.isAlive is false",
  "Have you tried turning yourself off and on again?",
  "404: Skill not found.",
  "NullPointerException at legs.java:42",
  "Process exited with code 1.",
  "git blame says: you.",
  "Merge conflict with a hammer.",
  "TypeError: cannot read property 'jump' of undefined",
  "Stack trace too embarrassing to display.",
  "Rolled back to last known good state.",
  "Works in dev. Not in prod.",
];

export const CHECKPOINT_MESSAGES = [
  "git commit -m 'still alive'",
  "git commit -m 'fixed it (probably)'",
  "git commit -m 'do not touch'",
  "git commit -m 'wip'",
];

// ---------------------------------------------------------------------
// Brand identity — Start Coding Club (sampled from the official logo).
// ---------------------------------------------------------------------
export const BRAND = {
  name: "Start Coding Club",
  short: "SCC",
  primary: 0x0310ff,   // electric blue — the play triangle (checkpoints, UI, safe glow)
  secondary: 0x6d0acb, // deep violet — gradient end (machinery accents)
  accent: 0xd317db,    // magenta — gradient start (DANGER: edges, hazard stripes)
  dark: 0x0a0a12,      // near-black (logo wordmark)
  light: 0xf2f2f7,     // off-white (safe platforms)
  css: {
    primary: "#0310FF",
    secondary: "#6D0ACB",
    accent: "#D317DB",
    dark: "#0A0A12",
    light: "#F2F2F7",
  },
  fontHeading: "'Montserrat', 'Segoe UI', Arial, sans-serif",
  fontMono: "'JetBrains Mono', 'Consolas', monospace",
  logo: "assets/logo.png",            // full colour horizontal logo
  logoIcon: "assets/logo-icon.png",   // colour icon only
  logoWhite: "assets/logo-white.png", // white horizontal logo (dark backgrounds)
  logoIconWhite: "assets/logo-icon-white.png",
};

// ---------------------------------------------------------------------
// Physics / player tuning — the "feel" of the game.
// ---------------------------------------------------------------------
export const PHYSICS = {
  tickRate: 120,           // fixed physics steps per second
  maxStepsPerFrame: 12,    // avoid spiral of death after tab-switching
  gravity: 30,             // m/s²
  fallGravityMul: 1.4,     // heavier fall = snappier jumps
  terminalVelocity: 45,
};

export const PLAYER = {
  radius: 0.35,
  height: 1.75,
  eyeHeight: 1.6,
  walkSpeed: 6.4,
  sprintSpeed: 9.8,
  groundAccel: 82,         // m/s² toward target speed with input
  groundDecel: 60,         // m/s² friction with no input
  airAccel: 34,            // crisp mid-air course correction
  airDecel: 2.5,           // gentle air drag when no input
  jumpVelocity: 9.75,      // ≈1.6 m jump at full hold
  jumpCutMul: 0.45,        // variable jump height: release early = short hop
  coyoteTime: 0.13,
  jumpBuffer: 0.13,
  stepHeight: 0.44,        // auto step-up on small ledges
  knockbackControlLock: 0.3,
  // phase dash (E / Q / Right-Click)
  dashSpeed: 16.0,         // m/s burst
  dashTime: 0.16,          // seconds of zero-gravity dash
  dashCooldown: 1.8,       // seconds between dashes
  // crouch-slide (C key)
  crouchHeight: 1.05,
  crouchEye: 0.92,
  crouchSpeed: 3.4,
  slideSpeed: 11.6,        // m/s at slide start
  slideTime: 0.72,
  slideFriction: 4.8,      // m/s² of slowdown while sliding
};

export const CAMERA = {
  baseFov: 85,
  sprintFovKick: 7,
  dashFovKick: 12,
  strafeRoll: 0.024,
  bobAmount: 0.038,
  bobSpeed: 1.75,
  landDipMax: 0.26,
  shakeDecay: 1.6,
};

// ---------------------------------------------------------------------
// Default user settings (persisted in localStorage by save.js)
// ---------------------------------------------------------------------
export const DEFAULT_SETTINGS = {
  sensitivity: 1.0,  // multiplier
  fov: 88,
  volume: 0.8,
  invertY: false,
  showTimer: true,
  showFps: true,
  autoSprint: false,
  quality: "auto", // 'auto' | 'high' | 'medium' | 'low'
};

export const DEATH_SCREEN_TIME = 0.6; // seconds of glitch before respawn
