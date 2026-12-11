// =====================================================================
// LEVEL 3 — "Stack Overflow" (vertical climb)
//
// Spiral up the outside of a giant "call stack" tower. Every block is
// a stack frame: each one is 0.8 m higher than the last. Falling more
// than `fallDeath` metres = StackOverflowError.
//
//   LAP 1  stack frames + FALLING CRATES (intro on a wide frame → test)  → CP1
//   LAP 2  PISTONS shove you off the ledge (intro on a wide frame →
//          single → alternating pair) + crates                             → CP2
//   LAP 3  CROUCH-SLIDE walkway under drills, slide-jump gap            → CP3
//          combine: crates + pistons spiral                              → CP4
//          final jump onto the tower roof → COMMIT gate
// =====================================================================

const R = 7;            // ring radius (block centres)
const STEP = 4;         // metres along the ring between blocks
const RISE = 0.8;       // height gain per block
const BH = 0.6;         // block thickness

/** Point on the square ring for block index i (14 blocks per lap). */
function ring(i) {
  const s = (((i * STEP) % 56) + 56) % 56;
  if (s < 14) return [R, R - s];
  if (s < 28) return [R - (s - 14), -R];
  if (s < 42) return [-R, -R + (s - 28)];
  return [-R + (s - 42), R];
}
const sideOf = (i) => {
  const s = (((i * STEP) % 56) + 56) % 56;
  return s < 14 ? 0 : s < 28 ? 1 : s < 42 ? 2 : 3;
};

/** A stack-frame block at ring index i (top height y). */
const block = (i, y, w = 2.6) => {
  const [x, z] = ring(i);
  return { at: [x, y, z], size: [w, BH, w] };
};

/** Piston in the tower face behind ring index i, pushing outward. */
const pusher = (i, y, offset = 0, period = 3.2) => {
  const [x, z] = ring(i);
  const m = [
    { pos: [4.4, y + 0.9, z], dir: "x" },
    { pos: [x, y + 0.9, -4.4], dir: "-z" },
    { pos: [-4.4, y + 0.9, z], dir: "-x" },
    { pos: [x, y + 0.9, 4.4], dir: "z" },
  ][sideOf(i)];
  return { type: "PusherPiston", ...m, length: 3.5, face: [2.2, 1.4], force: 13, period, offset };
};

/** Crate dropping onto ring index i. */
/** Crate dropping onto ring index i. `height` must keep it below the frame above. */
const crate = (i, y, offset = 0, period = 3.6, height = 8.5) => {
  const [x, z] = ring(i);
  return { type: "FallingCrate", pos: [x, y, z], size: 1.6, height, cable: height < 6 ? 0.3 : 1, period, offset, warn: 1.0, fall: height < 6 ? 0.3 : 0.4, rest: 0.6, rise: 0.9 };
};

const Y = (i) => +(i * RISE).toFixed(2);
const TOP = 31.2; // roof height
const WALK = 22.4; // lap-3 slide walkway height

// ---------------- build the climb ----------------
const platforms = [
  { at: [7, 0, 7.2], size: [5, 1, 5] }, // i0 start pad (kept clear of frame 1 above)
];
const traps = [];

// LAP 1 — crates
for (let i = 1; i <= 13; i++) {
  if (i === 2) platforms.push(block(i, Y(i), 4)); // wide frame for the crate intro
  else if (i === 7) platforms.push(block(i, Y(i), 4)); // corner rest
  else platforms.push(block(i, Y(i)));
}
traps.push(crate(2, Y(2), 0, 3.6));          // intro: lands on a wide frame (walk around it)
traps.push(crate(5, Y(5), 0.3, 3.4));        // test: lands on a narrow frame
traps.push(crate(9, Y(9), 0, 3.4));          // twist: two in a row, offset
traps.push(crate(10, Y(10), 0.5, 3.4));

// CP1 pad
platforms.push({ at: [7, Y(14), 7], size: [5, BH, 5] });

// LAP 2 — pistons
for (let i = 15; i <= 27; i++) {
  if (i === 16 || i === 21) platforms.push(block(i, Y(i), 4));
  else platforms.push(block(i, Y(i)));
}
traps.push(pusher(16, Y(16), 0));            // intro on a wide frame
traps.push(pusher(19, Y(19), 0.4));          // single on a narrow frame
traps.push(crate(20, Y(20), 0.2, 3.4, 4.2)); // low drop: the lap-3 landing pad is above
traps.push(pusher(22, Y(22), 0, 3.6));       // pair: the 2nd fires ~1 s after the 1st,
traps.push(pusher(23, Y(23), 0.72, 3.6));    // so you can hop along right behind the wave
traps.push(crate(24, Y(24), 0.6, 3.4, 3.6)); // low drop: a lap-3 frame is above
traps.push(pusher(26, Y(26), 0.25));

// LAP 3 — slide walkway (side 1) + slide-jump gap (side 2)
platforms.push({ at: [7, WALK, 0], size: [3, BH, 17] });          // walkway 1 (z 8.5 → -8.5)
platforms.push({ at: [5.25, WALK, -7], size: [6.5, BH, 3] });      // walkway 2 (x 8.5 → 2)
platforms.push({ at: [-5.65, WALK, -7], size: [5.7, BH, 3] });     // landing after the 4.8 m gap (CP3)
const DRILL = (z, offset) => ({
  type: "SpinningDrill", pos: [4, WALK + 1.45, z], dir: [1, 0, 0], length: 5.2, radius: 0.3, period: 4, offset,
  timing: { warn: 0.4, strike: 0.2, hold: 2.6, release: 0.4 },
});
traps.push(DRILL(3, 0), DRILL(-1.5, 0.3), DRILL(-4, 0.55));

// LAP 3 — combine climb (side 3 → side 4 → side 1 → roof)
const L3 = [
  [8, 23.2], [9, 24.0], [10, 24.8], [11, 25.6], [12, 26.4], [13, 27.2],
];
for (const [i, y] of L3) platforms.push(block(i, y));
traps.push(crate(8, 23.2, 0, 3.4));
traps.push(pusher(9, 24.0, 0));
traps.push(pusher(12, 26.4, 0.3));
platforms.push({ at: [7, 28, 7], size: [5, BH, 5] });               // CP4 pad
platforms.push(block(15, 28.8), block(16, 29.6), block(17, 30.4));
traps.push(pusher(15, 28.8, 0.5));
traps.push(crate(16, 29.6, 0.2, 3.4));
platforms.push({ at: [0, TOP, 0], size: [8, BH, 8], type: "neon" }); // tower roof

export default {
  id: "l3",
  stage: 3,
  name: "Stack Overflow",
  subtitle: "function climb() { return climb(); }",
  killY: -15,
  fallDeath: 5, // metres — fall further than this and the stack overflows
  abilities: { slide: true },
  medals: { gold: 180, silver: 280, bronze: 400 },

  mood: {
    background: 0x120a22,
    fog: [35, 210],
    sky: 0xb08cff,
    ground: 0x1a0f2e,
    key: 0xfff0f6,
    keyIntensity: 1.9,
    fill: 0.75,
    neon: 0x6a4dff,
  },

  spawn: { pos: [7, 0, 8.5], yaw: 0 },
  titleCam: { center: [0, 16, 0], radius: [24, 26], look: [0, 18, 4] },

  platforms,
  traps,

  checkpoints: [
    { pos: [7, Y(14), 6.5], yaw: 0, offset: [1.6, 1.4], trigger: [2.5, 1.6, 2.5] },
    { pos: [7, WALK, 6.8], yaw: 0, offset: [1.0, 0.6], trigger: [1.6, 1.6, 0.8] },
    { pos: [-5, WALK, -7], yaw: Math.PI / 2, offset: [-1.5, -1.0], trigger: [0.8, 1.6, 1.6] },
    { pos: [7, 28, 6.5], yaw: 0, offset: [1.6, 1.6], trigger: [2.5, 1.6, 2.5] },
  ],

  goal: { pos: [0, TOP, 0.5], width: 5, height: 4.5 },

  decor: [
    { type: "abyss", y: -45 },
    { type: "tower", center: [0, 0], half: 4, bottom: -45, top: TOP - BH, band: RISE * 14 },
    // hall
    { type: "wall", pos: [-46, 10, 0], size: [92, 120, 2], rotY: Math.PI / 2 },
    { type: "wall", pos: [46, 10, 0], size: [92, 120, 2], rotY: -Math.PI / 2 },
    { type: "wall", pos: [0, 10, -46], size: [92, 120, 2] },
    { type: "wall", pos: [0, 10, 46], size: [92, 120, 2], rotY: Math.PI },
    // gears & pipes
    { type: "gear", pos: [-43.5, 18, -12], radius: 14, teeth: 34, depth: 2.4, axis: "x", speed: 0.08, glow: true },
    { type: "gear", pos: [-43, 2, 16], radius: 8, teeth: 20, depth: 2, axis: "x", speed: -0.16 },
    { type: "gear", pos: [43.5, 30, 8], radius: 12, teeth: 30, depth: 2.2, axis: "x", speed: -0.1 },
    { type: "gear", pos: [10, 40, -43.5], radius: 16, teeth: 40, depth: 2.4, speed: 0.06 },
    { type: "gear", pos: [-18, 8, 43.5], radius: 9, teeth: 22, depth: 2, speed: 0.14, glow: true },
    { type: "pipe", from: [-44, -40, -30], to: [-44, 60, -30], radius: 1.6 },
    { type: "pipe", from: [30, -40, -44], to: [30, 60, -44], radius: 1.3, glow: true },
    { type: "pipe", from: [-45, 44, -20], to: [45, 44, -20], radius: 1 },
    { type: "piston", pos: [-24, -30, 20], height: 16, period: 3.4 },
    { type: "piston", pos: [26, -28, -22], height: 14, period: 2.9, offset: 0.4 },
    // brand
    { type: "banner", pos: [0, 40, -44.8], width: 40, variant: "dark" },
    { type: "banner", pos: [44.8, 14, -10], width: 26, variant: "dark", rotY: -Math.PI / 2 },
    { type: "banner", pos: [-44.8, 30, 14], width: 24, variant: "light", rotY: Math.PI / 2, glow: 0.22 },
    { type: "banner", pos: [4.03, 6, 0], width: 7, variant: "dark", rotY: Math.PI / 2 },
    { type: "banner", pos: [0, 18, -4.03], width: 7, variant: "dark", rotY: Math.PI },
    { type: "label", pos: [0, 58, -44.8], text: "STAGE 03 // STACK OVERFLOW", width: 50, mono: true, opacity: 0.7 },
    { type: "label", pos: [0, 37.6, 0], text: "return;", width: 8, mono: true, opacity: 0.9 },
    // signs
    {
      type: "sign", pos: [9.6, 1.8, 6.2], rotY: -0.9, width: 2.8, title: "stack.js",
      lines: ["// every frame is higher.", "// fall > 5m = StackOverflowError", "// look DOWN before you jump()."],
    },
    {
      type: "sign", pos: [9.8, 3.2, 1.2], rotY: -1.1, width: 2.8, title: "crate.js",
      lines: ["// a glowing target = a crate", "// is about to drop there.", "// don't stand in the square."],
    },
    {
      type: "sign", pos: [9.6, 14.6, 4.4], rotY: -1.1, width: 2.8, title: "piston.js",
      lines: ["// PISTONS hiss, then shove.", "// they don't kill. the fall does.", "// cross while they reload()."],
    },
    {
      type: "sign", pos: [9.4, 25, 7.6], rotY: -1.0, width: 2.9, title: "slide.js",
      lines: ["// C = crouch()", "// SPRINT + C = slide()", "// slide under the drills.", "// slide + SPACE = long_jump++"],
    },
    {
      type: "sign", pos: [2.6, 25, -9.2], rotY: 0.15, width: 2.6, title: "gap.js",
      lines: ["// gap > jump().", "// SPRINT + slide + jump."],
    },
  ],
};
