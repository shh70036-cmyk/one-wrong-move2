// =====================================================================
// LEVEL 1 — "Hello World" (tutorial)
//
// Structure (introduce → test → twist → combine):
//   A  movement + jumps + a sprint gap                     → CP1
//   B  swinging hammers: one slow (intro), two alternating  → CP2
//   C  @deprecated collapsing platforms, then the twist:
//      a collapsing panel under a swinging hammer           → CP3
//   D  NEON CHAMBER "hello_world.exe": blades running in floor
//      slots (introduced one at a time), CP4, then a pit with a
//      collapsing panel under a hammer (combine) → COMMIT gate
//
// Path runs along -Z. Platforms use `at: [x, TOP, z]`.
// =====================================================================
const ROOM = { x0: -6, x1: 8, zA: -128.2, zB: -186, floor: 2.5 };
const SAW = (z, period, offset = 0) => ({
  type: "SawBlade", buried: true, floorY: ROOM.floor, radius: 1.1,
  from: [-4.4, ROOM.floor - 0.25, z], to: [6.4, ROOM.floor - 0.25, z], period, offset,
});

export default {
  id: "l1",
  stage: 1,
  name: "Hello World",
  subtitle: 'console.log("try not to die");',
  killY: -15,
  medals: { gold: 150, silver: 240, bronze: 360 }, // seconds (used in phase 4)

  mood: {
    background: 0x0e0b20,
    fog: [30, 190],
    sky: 0x9a8cff,
    ground: 0x1a1030,
    key: 0xfff1e8,
    keyIntensity: 1.9,
    fill: 0.7,
    neon: 0x4f5cff,
  },

  spawn: { pos: [0, 0, 2], yaw: 0 },
  titleCam: { center: [0, 9, -60], radius: [24, 60], look: [4, 3, 20] },

  platforms: [
    // ---------------- A: movement & jumps ----------------
    { at: [0, 0, 0], size: [8, 1, 8] },
    { at: [0, 0, -9], size: [3, 1, 10], dangerEdges: true },
    { at: [0, 0, -17], size: [3, 1, 3] },
    { at: [-4.4, 1.1, -21.5], size: [2.2, 0.8, 2.2], dangerEdges: true }, // optional risk-reward overclock ledge
    { at: [0, 0.5, -21.5], size: [3, 1, 3] },
    { at: [-2, 1, -26], size: [3, 1, 3] },
    { at: [1, 1.5, -30.5], size: [3, 1, 3] },
    { at: [1, 1.5, -37.2], size: [4, 1, 4] },            // after the sprint gap → CP1
    // ---------------- B: hammers ----------------
    { at: [1, 1.5, -46.2], size: [2.4, 1, 14], dangerEdges: true },
    { at: [1, 1.5, -56.2], size: [5, 1, 6] },
    { at: [1, 1.5, -68.2], size: [2.2, 1, 18], dangerEdges: true },
    { at: [1, 1.5, -81.2], size: [6, 1, 8] },             // CP2
    // ---------------- C: collapsing (solid ones only) ----------------
    { at: [1, 2, -108.2], size: [5, 1, 5] },
    { at: [1, 2.5, -125.2], size: [4, 1, 6] },            // CP3, leads into the chamber door
    // ---------------- D: neon chamber ----------------
    { at: [1, ROOM.floor, -144.1], size: [14, 1, 31.8], type: "neon" }, // floor A (-128.2 → -160)
    { at: [1, ROOM.floor, -162.5], size: [3, 1, 3], type: "neon" },     // stepping tile in the pit
    { at: [1, ROOM.floor, -177.5], size: [14, 1, 17], type: "neon" },   // floor B (-169 → -186)
    // support columns
    { pos: [0, -12.5, 0], size: [3, 24, 3], type: "metal" },
    { pos: [1, -11.2, -37.2], size: [2, 24, 2], type: "metal" },
    { pos: [1, -11.2, -56.2], size: [2, 24, 2], type: "metal" },
    { pos: [1, -11.2, -81.2], size: [2.5, 24, 2.5], type: "metal" },
    { pos: [1, -10.7, -108.2], size: [2, 24, 2], type: "metal" },
  ],

  decals: [
    { type: "hazard", pos: [1, 1.5, -44.6], size: [2.4, 0, 0.5] },
    { type: "hazard", pos: [1, 1.5, -47.8], size: [2.4, 0, 0.5] },
  ],

  traps: [
    // B: hammer intro (brisk) then two alternating
    { type: "SwingingHammer", pos: [1, 8.9, -46.2], length: 6.5, angle: 62, period: 2.8, offset: 0 },
    { type: "SwingingHammer", pos: [1, 8.9, -64.7], length: 6.5, angle: 66, period: 2.3, offset: 0 },
    { type: "SwingingHammer", pos: [1, 8.9, -71.7], length: 6.5, angle: 66, period: 2.3, offset: 0.5 },

    // C: collapsing platforms (introduce → test)
    { type: "CollapsingPlatform", at: [1, 1.5, -88.7], size: [3, 0.6, 3] },
    { type: "CollapsingPlatform", at: [3, 1.5, -93.2], size: [3, 0.6, 3] },
    { type: "CollapsingPlatform", at: [0, 1.5, -97.7], size: [3, 0.6, 3] },
    { type: "CollapsingPlatform", at: [1, 2, -102.2], size: [3, 0.6, 3] },
    // C twist: collapsing panel under a hammer
    { type: "CollapsingPlatform", at: [1, 2, -114.2], size: [3, 0.6, 3] },
    { type: "SwingingHammer", pos: [1, 9.4, -114.2], length: 6.5, angle: 62, period: 2.5, offset: 0.25 },
    { type: "CollapsingPlatform", at: [1, 2.5, -119.2], size: [3, 0.6, 3] },

    // D: floor blades (one at a time, then faster, then a triple gauntlet)
    SAW(-134, 3.1),
    SAW(-139.5, 2.3, 0.3),
    SAW(-142.5, 2.5, 0.8),
    SAW(-150.5, 2.2, 0.1),
    SAW(-155, 2.6, 0),
    SAW(-157, 2.6, 0.5),
    // D combine: pit with a collapsing panel under a hammer
    { type: "CollapsingPlatform", at: [1, ROOM.floor, -167], size: [3, 0.6, 3] },
    { type: "SwingingHammer", pos: [1, 9.8, -167], length: 6.4, angle: 62, period: 2.4, offset: 0 },
  ],

  // Hand-crafted Byte Coins (value 1) & high-risk Overclock Coins (value 5)
  coins: [
    // Section A: runway lead-in + jump arcs + side overclock ledge
    { pos: [0, 1.15, -6.5] },
    { pos: [0, 1.15, -9.5] },
    { pos: [0, 1.15, -12.5] },
    { pos: [0, 1.8, -17] },
    { pos: [-4.4, 2.35, -21.5], value: 5 }, // risky side-ledge Overclock Coin
    { pos: [-2, 2.25, -26] },
    { pos: [1, 2.75, -30.5] },
    { pos: [1, 3.1, -33.9] },               // mid-air sprint/dash gap coin
    // Section B: hammer gauntlet baits
    { pos: [1, 2.7, -43.5] },
    { pos: [1, 2.7, -46.2] },               // right under Hammer 1
    { pos: [1, 2.7, -49.0] },
    { pos: [1, 2.7, -64.7] },
    { pos: [1, 2.95, -68.2], value: 5 },    // between alternating hammers
    { pos: [1, 2.7, -71.7] },
    // Section C: @deprecated collapsing speed-line
    { pos: [1, 2.75, -88.7] },
    { pos: [3, 2.75, -93.2] },
    { pos: [0, 2.75, -97.7] },
    { pos: [1, 3.25, -102.2] },
    { pos: [1, 3.45, -114.2] },             // under hammer on collapsing tile
    // Section D: neon chamber saw weaves + final pit Overclock Coin
    { pos: [-1.5, ROOM.floor + 1.15, -134] },
    { pos: [3.5, ROOM.floor + 1.15, -139.5] },
    { pos: [1, ROOM.floor + 1.15, -150.5] },
    { pos: [1, ROOM.floor + 1.15, -156] },
    { pos: [1, ROOM.floor + 1.65, -167], value: 5 }, // final pit Overclock Coin
  ],

  checkpoints: [
    { pos: [1, 1.5, -37.5], yaw: 0, side: 1.6 },
    { pos: [1, 1.5, -82], yaw: 0, side: 2.2 },
    { pos: [1, 2.5, -125], yaw: 0, side: 1.5, trigger: [2.2, 1.6, 0.8] },
    { pos: [1, ROOM.floor, -145], yaw: 0, side: -5, trigger: [7, 2, 0.8] },
  ],

  goal: { pos: [1, ROOM.floor, -181], width: 11, height: 5 },

  decor: [
    { type: "abyss", y: -45 },
    // the big hall around the outdoor part
    { type: "wall", pos: [-42, 0, -78], size: [230, 90, 2], rotY: Math.PI / 2 },
    { type: "wall", pos: [42, 0, -78], size: [230, 90, 2], rotY: -Math.PI / 2 },
    { type: "wall", pos: [0, 0, 34], size: [86, 90, 2], rotY: Math.PI },
    { type: "wall", pos: [0, 0, -192], size: [86, 90, 2] },
    // the neon chamber (building inside the hall)
    {
      type: "room", x: [ROOM.x0, ROOM.x1], z: [ROOM.zA, ROOM.zB], floorY: ROOM.floor, height: 9,
      bottom: -30, doorFront: 4, doorBack: 0, doorX: 1, trim: 0x5a68ff,
    },
    // gears
    { type: "gear", pos: [-39.5, 14, -18], radius: 11, teeth: 28, depth: 2, axis: "x", speed: 0.12 },
    { type: "gear", pos: [-39, 2, -50], radius: 6.5, teeth: 16, depth: 1.6, axis: "x", speed: -0.22 },
    { type: "gear", pos: [39.5, 16, -45], radius: 13, teeth: 32, depth: 2, axis: "x", speed: -0.09, glow: true },
    { type: "gear", pos: [39, 0, -95], radius: 7, teeth: 18, depth: 1.6, axis: "x", speed: 0.17 },
    { type: "gear", pos: [-39.5, 20, -110], radius: 14, teeth: 36, depth: 2.4, axis: "x", speed: 0.07, glow: true },
    { type: "gear", pos: [-20, 28, -189], radius: 15, teeth: 36, depth: 2.4, speed: 0.07 },
    { type: "gear", pos: [22, 14, -188.5], radius: 9, teeth: 22, depth: 2, speed: -0.13, glow: true },
    // pipes
    { type: "pipe", from: [-39, -4, 30], to: [-39, -4, -190], radius: 1.3 },
    { type: "pipe", from: [39, 26, 30], to: [39, 26, -190], radius: 1.1, glow: true },
    { type: "pipe", from: [-40, 32, -80], to: [40, 32, -80], radius: 0.9 },
    { type: "pipe", from: [-30, -45, -150], to: [-30, 50, -150], radius: 1.6 },
    { type: "pipe", from: [27, -45, -140], to: [27, 50, -140], radius: 1.2 },
    // pistons pumping far below
    { type: "piston", pos: [-20, -26, -70], height: 16, period: 3.4 },
    { type: "piston", pos: [22, -24, -26], height: 14, period: 2.8, offset: 0.4 },
    { type: "piston", pos: [-18, -28, -8], height: 18, period: 3.9, offset: 0.7 },
    { type: "piston", pos: [18, -26, -100], height: 16, period: 3.1, offset: 0.2 },
    // brand
    { type: "banner", pos: [1, 15.5, -127.5], width: 16, variant: "dark" },
    { type: "banner", pos: [-40.5, 12, -62], width: 26, variant: "light", rotY: Math.PI / 2, glow: 0.22 },
    { type: "banner", pos: [40.5, 6, -14], width: 22, variant: "dark", rotY: -Math.PI / 2 },
    { type: "banner", pos: [1, 5.2, -185.4], width: 9, variant: "dark" },
    { type: "label", pos: [0, 38, -190.5], text: "STAGE 01 // HELLO WORLD", width: 50, mono: true, opacity: 0.7 },
    { type: "label", pos: [1, 21, -127.5], text: "hello_world.exe", width: 18, mono: true, opacity: 0.85 },
    // tutorial signs (code style)
    {
      type: "sign", pos: [-3.3, 1.7, -3.4], rotY: 0.5, width: 2.8, title: "tutorial.js",
      lines: ["// welcome to the build pipeline", "WASD     move()", "SHIFT    sprint()  C  slide()", "E / RMB  dash()", "GOLD     collect_bytes()"],
    },
    {
      type: "sign", pos: [2.6, 1.6, -11], rotY: -0.5, width: 3, title: "jump.js",
      lines: ["// press SPACE to jump().", "// grab BYTE COINS (-0.25s each).", "", "hold SPACE = big jump()", "E / RMB    = phase_dash()"],
    },
    {
      type: "sign", pos: [-1.8, 3.2, -31.5], rotY: 0.45, width: 2.8, title: "sprint.js",
      lines: ["// some gaps need speed.", "SHIFT + SPACE", "= long_jump()"],
    },
    {
      type: "sign", pos: [3.6, 3.1, -38.5], rotY: -0.55, width: 3, title: "hammer.js",
      lines: ["// MAGENTA = DANGER.", "// the head glows brightest", "// at the bottom. listen()", "// for the click. then GO."],
    },
    {
      type: "sign", pos: [4.6, 3.1, -82.5], rotY: -0.5, width: 3, title: "deprecated.js",
      lines: ["// @deprecated panels", "// collapse 0.6s after", "// you land. don't stop()."],
    },
    {
      type: "sign", pos: [-3.6, 4.4, -130.5], rotY: 0.35, width: 3.4, title: "hello_world.exe",
      lines: ["// blades run in the floor slots.", "// the glowing slot = the path.", "// read it. time it(). cross."],
    },
    {
      type: "sign", pos: [6.6, 4.4, -158.5], rotY: -0.5, width: 3, title: "final.js",
      lines: ["// stand on the solid tile.", "// wait for the hammer.", "// then jump() twice. fast."],
    },
  ],
};
