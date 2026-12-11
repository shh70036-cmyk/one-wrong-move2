// =====================================================================
// LEVEL 4 — "Memory Leak"
//
// The heap is leaking: a glowing DATA FLOOD rises under you and every
// tile you touch gets freed (dissolves) — keep moving, keep climbing.
//
//   SEG 0  dissolving floor intro (wide strip) → dissolving steps      → CP1
//   SEG 1  SAW BLADES on rails across a walkway (intro → faster)      → CP2
//   SEG 2  twin saws circling an arena, then a one-tile-wide
//          dissolving bridge crossed by saws (no stopping!)           → CP3
//   SEG 3  combine: dissolving stair + saws + faster flood → COMMIT
//
// The flood always restarts 3.5 m under your respawn point, with a
// 1.5 s grace period, and rises at a constant per-segment speed.
// =====================================================================
const RAIL_SAW = (z, top, period, offset = 0, span = 3.5) => ({
  type: "SawBlade", from: [-span, top + 1.15, z], to: [span, top + 1.15, z], radius: 1.0, period, offset,
});
const STEP_TILE = (x, top, z) => ({ type: "DissolvingFloor", at: [x, top, z], size: [3, 0.6, 3], cell: 3, delay: 0.5 });

export default {
  id: "l4",
  stage: 4,
  name: "Memory Leak",
  subtitle: "malloc() without free() — the heap is rising",
  killY: -15,
  abilities: { slide: true },
  medals: { gold: 120, silver: 190, bronze: 300 },

  mood: {
    background: 0x0c0618,
    fog: [25, 170],
    sky: 0x8c7cff,
    ground: 0x2a0638,
    key: 0xf6eeff,
    keyIntensity: 1.6,
    fill: 0.65,
    neon: 0x4f5cff,
  },

  spawn: { pos: [0, 0, 2.5], yaw: 0 },
  titleCam: { center: [0, 14, -80], radius: [20, 60], look: [4, 4, 20] },

  platforms: [
    { at: [0, 0, 0], size: [8, 1, 8], type: "neon" },                 // start
    { at: [0, 0.8, -23.5], size: [5, 1, 5], type: "neon" },
    { at: [0, 3.2, -44], size: [6, 1, 6], type: "neon" },             // CP1
    { at: [0, 3.2, -55], size: [3, 1, 16], type: "neon", dangerEdges: true }, // saw walkway
    { at: [0, 6.4, -80], size: [6, 1, 6], type: "neon" },             // CP2
    { at: [0, 6.4, -91], size: [12, 1, 16], type: "neon" },           // circle-saw arena
    { at: [0, 7.2, -121], size: [6, 1, 6], type: "neon" },            // CP3
    { at: [0, 12, -164], size: [8, 1, 8], type: "neon" },             // goal
  ],

  traps: [
    // the flood itself
    { type: "RisingHazard", below: 3.5, grace: 1.5, rates: [0.22, 0.2, 0.24, 0.28], titleY: -6 },

    // SEG 0 — dissolving intro
    { type: "DissolvingFloor", at: [0, 0, -12], size: [4, 0.6, 16], cell: 2, delay: 0.5 },
    STEP_TILE(0, 1.6, -29),
    STEP_TILE(2, 2.4, -33.5),
    STEP_TILE(0, 3.2, -38),

    // SEG 1 — rail saws across the walkway
    RAIL_SAW(-51, 3.2, 2.8, 0),
    RAIL_SAW(-55.5, 3.2, 2.2, 0.3),
    RAIL_SAW(-60, 3.2, 2.6, 0.6),
    STEP_TILE(0, 4, -66.5),
    STEP_TILE(-2, 4.8, -70.5),
    STEP_TILE(0, 5.6, -74.5),

    // SEG 2 — twin circling saws + dissolving bridge with crossing saws
    { type: "SawBlade", path: "circle", center: [0, 7.55, -91], pathRadius: 4, radius: 1.0, period: 4.4, offset: 0 },
    { type: "SawBlade", path: "circle", center: [0, 7.55, -91], pathRadius: 4, radius: 1.0, period: 4.4, offset: 0.5 },
    { type: "DissolvingFloor", at: [0, 6.4, -108.5], size: [2, 0.6, 19], cell: 2, delay: 0.5 },
    RAIL_SAW(-104, 6.4, 2.4, 0, 3),
    RAIL_SAW(-111, 6.4, 2.4, 0.03, 3),

    // SEG 3 — combine: dissolving stair, saw, dissolving runway with saws
    STEP_TILE(0, 8, -127.5),
    STEP_TILE(2.5, 8.8, -131.5),
    STEP_TILE(0, 9.6, -135.5),
    RAIL_SAW(-135.5, 9.6, 2.6, 0.2, 3),
    STEP_TILE(-2.5, 10.4, -139.5),
    STEP_TILE(0, 11.2, -143.5),
    { type: "DissolvingFloor", at: [0, 11.2, -152], size: [4, 0.6, 12], cell: 2, delay: 0.5 },
    // timed against the stair saw so one clean run-through exists every cycle
    RAIL_SAW(-149.5, 11.2, 2.6, 0.2),
    RAIL_SAW(-154.5, 11.2, 2.6, 0.4),
  ],

  checkpoints: [
    { pos: [0, 3.2, -44], yaw: 0, side: 2.2, trigger: [3, 1.6, 0.8] },
    { pos: [0, 6.4, -80], yaw: 0, side: 2.2, trigger: [3, 1.6, 0.8] },
    { pos: [0, 7.2, -121], yaw: 0, side: 2.2, trigger: [3, 1.6, 0.8] },
  ],

  goal: { pos: [0, 12, -165], width: 5, height: 4.5 },

  decor: [
    // hall
    { type: "wall", pos: [-40, 10, -80], size: [220, 110, 2], rotY: Math.PI / 2 },
    { type: "wall", pos: [40, 10, -80], size: [220, 110, 2], rotY: -Math.PI / 2 },
    { type: "wall", pos: [0, 10, -190], size: [80, 110, 2] },
    { type: "wall", pos: [0, 10, 28], size: [80, 110, 2], rotY: Math.PI },
    { type: "gear", pos: [-37.5, 20, -40], radius: 13, teeth: 32, depth: 2.2, axis: "x", speed: 0.08, glow: true },
    { type: "gear", pos: [37.5, 12, -100], radius: 11, teeth: 28, depth: 2, axis: "x", speed: -0.12 },
    { type: "gear", pos: [-37, 28, -140], radius: 9, teeth: 22, depth: 2, axis: "x", speed: 0.18 },
    { type: "gear", pos: [-12, 34, -187.5], radius: 15, teeth: 36, depth: 2.4, speed: 0.06 },
    { type: "gear", pos: [16, 20, -187], radius: 8, teeth: 20, depth: 2, speed: -0.15, glow: true },
    { type: "pipe", from: [-37, 4, 25], to: [-37, 4, -188], radius: 1.4 },
    { type: "pipe", from: [37, 30, 25], to: [37, 30, -188], radius: 1.1, glow: true },
    { type: "pipe", from: [-40, 45, -70], to: [40, 45, -70], radius: 0.9 },
    // pillars holding the course out of the flood
    { type: "column", pos: [0, -30, -44], height: 32.6, size: 1.6 },
    { type: "column", pos: [0, -30, -80], height: 35.8, size: 1.6 },
    { type: "column", pos: [0, -30, -121], height: 36.6, size: 1.6 },
    { type: "column", pos: [0, -30, -164], height: 41.4, size: 2 },
    // brand
    { type: "banner", pos: [0, 30, -188.6], width: 40, variant: "dark" },
    { type: "banner", pos: [-38.6, 14, -80], width: 26, variant: "light", rotY: Math.PI / 2, glow: 0.22 },
    { type: "banner", pos: [38.6, 22, -30], width: 24, variant: "dark", rotY: -Math.PI / 2 },
    { type: "label", pos: [0, 48, -188.6], text: "STAGE 04 // MEMORY LEAK", width: 48, mono: true, opacity: 0.7 },
    { type: "label", pos: [-38.6, 34, -130], text: "HEAP USAGE: 99%", width: 24, rotY: Math.PI / 2, mono: true, opacity: 0.6 },
    // signs
    {
      type: "sign", pos: [-3.3, 1.8, -2.6], rotY: 0.5, width: 2.9, title: "leak.c",
      lines: ["// the heap is leaking.", "// the DATA FLOOD rises. keep moving.", "// tiles you touch get free()'d."],
    },
    {
      type: "sign", pos: [-2.8, 5.1, -42.4], rotY: 0.5, width: 2.7, title: "saw.c",
      lines: ["// SAWS ride the glowing rails.", "// time it(). don't wait too long:", "// the flood won't."],
    },
    {
      type: "sign", pos: [-4.2, 8.4, -82.6], rotY: 0.5, width: 2.8, title: "gc.c",
      lines: ["// the bridge dissolves under you.", "// no stopping on it.", "// pick your moment from the arena."],
    },
  ],
};
