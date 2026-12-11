// =====================================================================
// LEVEL 6 — "Production Deploy" (final gauntlet, timed)
// Every trap from stages 1–5, back to back. Each segment has a DEPLOY
// WINDOW countdown — miss it and you're rolled back to the checkpoint.
//
//   A  hammers → @deprecated floors → moving platform           → CP1
//   B  neon chamber: floor blades → presses over a belt →
//      slide-drills → laser gate + flame row                   → CP2 / CP3
//   C  climb along the wall: crates + pistons → slide-jump gap  → CP4
//   D  the data flood rises: dissolving runway with lasers and
//      flames, dissolving stair → the giant DEPLOY GATE opens
// =====================================================================

const F = 1.6;   // chamber floor height
const H = 6.4;   // upper deck height
const BLADE = (z, period, offset) => ({
  type: "SawBlade", buried: true, floorY: F, radius: 1.1, from: [-4.4, F - 0.25, z], to: [4.4, F - 0.25, z], period, offset,
});
const PRESS = (z, offset) => ({ type: "HydraulicPress", pos: [0, F, z], size: [4.4, 2.6], height: 4.2, period: 2.8, offset });
const DRILL = (z, offset) => ({
  type: "SpinningDrill", pos: [6, F + 1.45, z], dir: [-1, 0, 0], length: 12, radius: 0.3, period: 4, offset,
  timing: { warn: 0.4, strike: 0.25, hold: 2.6, release: 0.4 },
});
const FLAMES = (z, xs, y, period, offset) =>
  xs.map((x) => ({ type: "FlameJet", pos: [x, y, z], dir: [0, 1, 0], length: 3, radius: 0.6, period, offset, warn: 0.75, burn: 1.0 }));
const STEP = (x, top, z) => ({ type: "DissolvingFloor", at: [x, top, z], size: [3, 0.6, 3], cell: 3, delay: 0.5 });
const CRATE = (x, top, z, offset) => ({
  type: "FallingCrate", pos: [x, top, z], size: 1.6, height: 8, cable: 1, period: 3.4, offset, warn: 1.0, fall: 0.4, rest: 0.6, rise: 0.9,
});
const PUSH = (top, z, offset) => ({
  type: "PusherPiston", pos: [-3.6, top + 0.9, z], dir: "x", length: 3.2, face: [2.2, 1.4], force: 13, period: 3.2, offset,
});

export default {
  id: "l6",
  stage: 6,
  name: "Production Deploy",
  subtitle: "git push --force origin production  // no pressure",
  killY: -15,
  abilities: { slide: true },
  medals: { gold: 240, silver: 360, bronze: 480 },
  // seconds per segment: spawn→CP1, CP1→CP2, CP2→CP3, CP3→CP4, CP4→gate
  segmentTime: [75, 75, 60, 75, 70],

  mood: {
    background: 0x0a0716,
    fog: [26, 190],
    sky: 0x8a7cff,
    ground: 0x1a0a2c,
    key: 0xfff1f8,
    keyIntensity: 1.7,
    fill: 0.65,
    neon: 0x4f5cff,
  },

  spawn: { pos: [0, 0, 2.5], yaw: 0 },
  titleCam: { center: [0, 14, -150], radius: [20, 70], look: [4, 6, 30] },

  platforms: [
    // ---------- A ----------
    { at: [0, 0, 0], size: [8, 1, 8] },
    { at: [0, 0, -12], size: [2.4, 1, 16], dangerEdges: true },
    { at: [0, F, -32], size: [3, 1, 3] },                                  // solid: wait here for the moving platform
    { at: [0, F, -50], size: [6, 1, 6] },                                  // CP1
    // ---------- B (chamber) ----------
    { at: [0, F, -62], size: [12, 1, 18], type: "neon" },                  // blades (-53 → -71)
    { at: [0, F, -84], size: [12, 1, 2], type: "neon" },                   // landing after the belt
    { at: [0, F, -90], size: [12, 1, 10], type: "neon" },                  // drills (-85 → -95)  CP2
    { at: [0, F, -102.5], size: [12, 1, 15], type: "neon" },               // lasers + flames (-95 → -110) CP3
    // ---------- C ----------
    { at: [0, F, -113], size: [4, 1, 6] },                                 // outside the door
    { at: [-1.5, 2.4, -120], size: [2.6, 0.6, 2.6] },
    { at: [-1.5, 3.2, -124], size: [2.6, 0.6, 2.6] },
    { at: [-1.5, 4.0, -128], size: [2.6, 0.6, 2.6] },
    { at: [-1.5, 4.8, -132], size: [2.6, 0.6, 2.6] },
    { at: [-1.5, 5.6, -136], size: [2.6, 0.6, 2.6] },
    { at: [-1.5, H, -140], size: [2.6, 0.6, 2.6] },
    { at: [0, H, -146], size: [6, 1, 6] },                                 // pad
    { at: [0, H, -156], size: [3, 1, 14], dangerEdges: true },             // slide walkway (-149 → -163)
    { at: [0, H, -170.6], size: [6, 1, 6] },                               // CP4 after the 4.6 m gap
    { pos: [-4.5, -3, -139.5], size: [1, 34, 47], type: "metal" },         // the wall (pistons + drills mount here)
    // ---------- D ----------
    { at: [0, 9.6, -216], size: [13.2, 1, 14], type: "neon" },             // deploy plaza (as wide as the gate: no way around it)
  ],

  traps: [
    // A
    { type: "SwingingHammer", pos: [0, 7.4, -9], length: 6.5, angle: 62, period: 2.6, offset: 0 },
    { type: "SwingingHammer", pos: [0, 7.4, -15], length: 6.5, angle: 62, period: 2.6, offset: 0.62 },
    { type: "CollapsingPlatform", at: [0, 0, -23], size: [3, 0.6, 3] },
    { type: "CollapsingPlatform", at: [2, 0.8, -27.5], size: [3, 0.6, 3] },
    { type: "MovingPlatform", from: [0, F - 0.25, -37.5], to: [0, F - 0.25, -45.4], size: [3, 0.5, 3], period: 5.5 },
    // B
    BLADE(-58, 2.8, 0),
    BLADE(-64, 2.8, 0.25),
    { type: "ConveyorBelt", at: [0, F, -77], size: [4, 0.6, 12], dir: "z", speed: 2.4 },   // -71 → -83
    PRESS(-74, 0),
    PRESS(-80, 0.4),   // lags the first press by the belt-slowed walk time
    DRILL(-88.5, 0),
    DRILL(-91.5, 0.3),
    { type: "LaserGrid", mode: "blink", from: [-5.6, F, -99], to: [5.6, F, -99], beams: [0.35, 0.95, 1.55], period: 2.8, offset: 0, onTime: 1.2, warnTime: 0.6 },
    ...FLAMES(-104, [-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8], F, 3.0, 0.4),
    // C
    CRATE(-1.5, 3.2, -124, 0),
    PUSH(4.0, -128, 0),
    PUSH(5.6, -136, 0.5),
    CRATE(-1.5, H, -140, 0.5),
    { type: "SpinningDrill", pos: [-4, H + 1.45, -153], dir: [1, 0, 0], length: 5.7, radius: 0.3, period: 4, offset: 0, timing: { warn: 0.4, strike: 0.2, hold: 2.6, release: 0.4 } },
    { type: "SpinningDrill", pos: [-4, H + 1.45, -157.5], dir: [1, 0, 0], length: 5.7, radius: 0.3, period: 4, offset: 0.3, timing: { warn: 0.4, strike: 0.2, hold: 2.6, release: 0.4 } },
    // D — the flood is released at CP4
    { type: "RisingHazard", below: 3.5, grace: 1.5, rates: [0.25], startCp: 3, titleY: -25 },
    { type: "DissolvingFloor", at: [0, H, -183.6], size: [4, 0.6, 20], cell: 2, delay: 0.5 },   // -173.6 → -193.6
    { type: "LaserGrid", mode: "blink", from: [-2.4, H, -179], to: [2.4, H, -179], beams: [0.35, 0.95, 1.55], period: 2.6, offset: 0, onTime: 1.0, warnTime: 0.6 },
    ...FLAMES(-187, [-1.6, 0, 1.6], H, 2.6, 0.45),
    STEP(0, 7.2, -197),
    STEP(0, 8.0, -201.5),
    STEP(0, 8.8, -206),
  ],

  checkpoints: [
    { pos: [0, F, -50], yaw: 0, side: 2.2, trigger: [3, 1.6, 0.8] },
    { pos: [0, F, -86], yaw: 0, side: -4.5, trigger: [6, 2, 0.8] },
    { pos: [0, F, -96.5], yaw: 0, side: 4.5, trigger: [6, 2, 0.8] },
    { pos: [0, H, -170.6], yaw: 0, side: 2.2, trigger: [3, 1.6, 0.8] },
  ],

  goal: { type: "deploy", pos: [0, 9.6, -219], width: 10, height: 9, openDistance: 17 },

  decor: [
    // chamber for segment B
    { type: "room", x: [-6, 6], z: [-53, -110], floorY: F, height: 9, bottom: -30, doorFront: 6, doorBack: 4, trim: 0x5a68ff },
    // hall
    { type: "wall", pos: [-44, 10, -110], size: [280, 110, 2], rotY: Math.PI / 2 },
    { type: "wall", pos: [44, 10, -110], size: [280, 110, 2], rotY: -Math.PI / 2 },
    { type: "wall", pos: [0, 10, -240], size: [88, 110, 2] },
    { type: "wall", pos: [0, 10, 26], size: [88, 110, 2], rotY: Math.PI },
    { type: "gear", pos: [-41.5, 16, -30], radius: 13, teeth: 32, depth: 2.2, axis: "x", speed: 0.08 },
    { type: "gear", pos: [41.5, 22, -120], radius: 15, teeth: 36, depth: 2.4, axis: "x", speed: -0.07, glow: true },
    { type: "gear", pos: [-41, 30, -180], radius: 10, teeth: 26, depth: 2, axis: "x", speed: 0.14 },
    { type: "gear", pos: [-20, 34, -237.5], radius: 16, teeth: 40, depth: 2.4, speed: 0.06, glow: true },
    { type: "gear", pos: [22, 20, -237], radius: 9, teeth: 22, depth: 2, speed: -0.15 },
    { type: "pipe", from: [-41, 4, 24], to: [-41, 4, -238], radius: 1.4 },
    { type: "pipe", from: [41, 34, 24], to: [41, 34, -238], radius: 1.1, glow: true },
    { type: "pipe", from: [-44, 46, -200], to: [44, 46, -200], radius: 1 },
    { type: "piston", pos: [-22, -26, -20], height: 16, period: 3.2 },
    { type: "piston", pos: [24, -24, -60], height: 14, period: 2.7, offset: 0.4 },
    // pillars under the decks
    { type: "column", pos: [0, -30, -50], height: 31, size: 1.6 },
    { type: "column", pos: [0, -30, -146], height: 35.8, size: 1.6 },
    { type: "column", pos: [0, -30, -170.6], height: 35.8, size: 1.6 },
    { type: "column", pos: [-5, -30, -216], height: 39, size: 2 },
    { type: "column", pos: [5, -30, -216], height: 39, size: 2 },
    // brand
    { type: "banner", pos: [0, 15, -52.4], width: 14, variant: "dark" },
    { type: "banner", pos: [0, 34, -238.6], width: 48, variant: "dark" },
    { type: "banner", pos: [-43, 16, -100], width: 30, variant: "light", rotY: Math.PI / 2, glow: 0.22 },
    { type: "banner", pos: [43, 16, -190], width: 28, variant: "dark", rotY: -Math.PI / 2 },
    { type: "label", pos: [0, 54, -238.6], text: "STAGE 06 // PRODUCTION", width: 50, mono: true, opacity: 0.75 },
    { type: "label", pos: [0, 22, -52.4], text: "staging → production", width: 16, mono: true, opacity: 0.8 },
    // signs
    {
      type: "sign", pos: [-3.4, 1.8, -2.4], rotY: 0.5, width: 2.9, title: "deploy.yml",
      lines: ["// final build. every trap you know.", "// each stage has a DEPLOY WINDOW.", "// miss it → rollback."],
    },
    {
      type: "sign", pos: [-4, 3.4, -111.4], rotY: 0.6, width: 2.6, title: "release.yml",
      lines: ["// climb. watch the crates.", "// pistons shove from the wall."],
    },
    {
      type: "sign", pos: [-2.8, 9, -172.4], rotY: 0.5, width: 2.8, title: "hotfix.yml",
      lines: ["// the heap is leaking again.", "// RUN. don't stop.", "// the gate opens for you."],
    },
  ],
};
