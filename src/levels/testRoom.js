// =====================================================================
// Test Chamber (Stage 00) — Phase 1 feel-test room.
// Movement → jumps (incl. step-up + rising platforms) → moving platform
// → checkpoint → swinging hammer bridge → COMMIT gate.
// The path runs along -Z. Platform pos = box centre, size = full size.
// =====================================================================
export default {
  id: "test",
  stage: 0,
  name: "Test Chamber",
  subtitle: "unit_tests.run()",
  killY: -15,

  mood: {
    background: 0x0d0a1c,
    fog: [28, 175],
    sky: 0x9a8cff,
    ground: 0x1a1030,
    key: 0xfff1e8,
    keyIntensity: 1.9,
    fill: 0.7,
  },

  spawn: { pos: [0, 0, 2], yaw: 0 },

  platforms: [
    // start pad
    { pos: [0, -0.5, 0], size: [8, 1, 8], type: "safe" },
    // walkway with a small step (tests auto step-up)
    { pos: [0, -0.5, -9], size: [3, 1, 10], type: "safe", dangerEdges: true },
    { pos: [0, 0.15, -12], size: [3, 0.3, 4], type: "safe" },
    // jump sequence (rising)
    { pos: [0, -0.2, -17.5], size: [2.5, 1, 2.5], type: "safe" },
    { pos: [1.5, 0.3, -21.5], size: [2.5, 1, 2.5], type: "safe" },
    { pos: [-0.5, 0.8, -25.5], size: [2.5, 1, 2.5], type: "safe" },
    // landing pad + checkpoint
    { pos: [0, 0.8, -43], size: [6, 1, 6], type: "safe" },
    // hammer bridge
    { pos: [0, 0.8, -54], size: [2.2, 1, 16], type: "safe", dangerEdges: true },
    // end pad
    { pos: [0, 0.8, -66], size: [8, 1, 8], type: "safe" },
    // support columns (decorative but solid)
    { pos: [0, -11.7, -43], size: [2, 24, 2], type: "metal" },
    { pos: [0, -11.7, -66], size: [2.5, 24, 2.5], type: "metal" },
    { pos: [0, -12.5, 0], size: [3, 24, 3], type: "metal" },
  ],

  decals: [
    { type: "hazard", pos: [0, 1.3, -52.4], size: [2.2, 0, 0.6] },
    { type: "hazard", pos: [0, 1.3, -55.6], size: [2.2, 0, 0.6] },
  ],

  traps: [
    { type: "MovingPlatform", from: [0, 1.05, -30], to: [0, 1.05, -38.4], size: [3, 0.5, 3], period: 6.5 },
    { type: "SwingingHammer", pos: [0, 9.5, -54], length: 7.3, axis: "z", angle: 65, period: 2.6, offset: 0, head: [2.6, 1.6, 1.6] },
  ],

  checkpoints: [{ pos: [0, 1.3, -42], yaw: 0, side: 2.2, trigger: [3, 1.6, 0.8] }],

  goal: { pos: [0, 1.3, -68], width: 5, height: 4.5 },

  decor: [
    { type: "abyss", y: -45 },
    // hall walls
    { type: "wall", pos: [-42, 0, -40], size: [150, 90, 2], rotY: Math.PI / 2 },
    { type: "wall", pos: [42, 0, -40], size: [150, 90, 2], rotY: -Math.PI / 2 },
    { type: "wall", pos: [0, 0, -112], size: [86, 90, 2] },
    { type: "wall", pos: [0, 0, 34], size: [86, 90, 2], rotY: Math.PI },
    // giant gears
    { type: "gear", pos: [-39.5, 14, -18], radius: 11, teeth: 28, depth: 2, axis: "x", speed: 0.12 },
    { type: "gear", pos: [-39, 2, -36], radius: 6.5, teeth: 16, depth: 1.6, axis: "x", speed: -0.22, phase: 0.1 },
    { type: "gear", pos: [39.5, 16, -40], radius: 13, teeth: 32, depth: 2, axis: "x", speed: -0.09, glow: true },
    { type: "gear", pos: [39, 0, -62], radius: 7, teeth: 18, depth: 1.6, axis: "x", speed: 0.17 },
    { type: "gear", pos: [-16, 24, -109], radius: 15, teeth: 36, depth: 2.4, speed: 0.07 },
    { type: "gear", pos: [14, 9, -108.5], radius: 8.5, teeth: 22, depth: 2, speed: -0.13, glow: true },
    // pipes
    { type: "pipe", from: [-39, -4, 30], to: [-39, -4, -108], radius: 1.3 },
    { type: "pipe", from: [39, 26, 30], to: [39, 26, -108], radius: 1.1, glow: true },
    { type: "pipe", from: [-30, -45, -104], to: [-30, 50, -104], radius: 1.6 },
    { type: "pipe", from: [27, -45, -100], to: [27, 50, -100], radius: 1.2 },
    { type: "pipe", from: [-40, 32, -80], to: [40, 32, -80], radius: 0.9 },
    // distant pistons pumping below the path
    { type: "piston", pos: [-20, -26, -70], height: 16, period: 3.4 },
    { type: "piston", pos: [22, -24, -26], height: 14, period: 2.8, offset: 0.4 },
    { type: "piston", pos: [-18, -28, -8], height: 18, period: 3.9, offset: 0.7 },
    { type: "piston", pos: [16, -26, -84], height: 16, period: 3.1, offset: 0.2 },
    // brand
    { type: "banner", pos: [0, 22, -110.5], width: 44, variant: "dark" },
    { type: "banner", pos: [-40.5, 12, -62], width: 26, variant: "light", rotY: Math.PI / 2, glow: 0.22 },
    { type: "banner", pos: [40.5, 6, -14], width: 22, variant: "dark", rotY: -Math.PI / 2 },
    { type: "label", pos: [0, 38, -110.5], text: "STAGE 00 // TEST CHAMBER", width: 46, mono: true, opacity: 0.7 },
    { type: "label", pos: [-40.5, 30, -30], text: "BUILD PIPELINE", width: 30, rotY: Math.PI / 2, opacity: 0.55 },
    // tutorial signs (code style)
    {
      type: "sign", pos: [-3.3, 1.7, -3.4], rotY: 0.5, width: 2.6, title: "tutorial.js",
      lines: ["// welcome to the build pipeline", "WASD    move()", "MOUSE   look()", "SHIFT   sprint()", "R       respawn()"],
    },
    {
      type: "sign", pos: [2.6, 1.6, -11], rotY: -0.5, width: 3, title: "jump.js",
      lines: ["// press SPACE to jump().", "// try not to die().", "", "hold SPACE  = big jump()", "tap  SPACE  = small hop()"],
    },
    {
      type: "sign", pos: [-2.8, 2.6, -24.5], rotY: 0.5, width: 3, title: "platform.js",
      lines: ["// moving platforms carry you.", "// momentum is free()."],
    },
    {
      type: "sign", pos: [-2.6, 2.9, -45.5], rotY: 0.55, width: 3.2, title: "hammer.js",
      lines: ["// MAGENTA = DANGER.", "// watch the glow. listen()", "// for the click. then GO."],
    },
  ],
};
