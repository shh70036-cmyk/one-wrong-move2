// =====================================================================
// LEVEL 2 — "The Compiler"
// Fully indoor neon chambers. New: conveyor belts, drills, presses.
//
//   R1 LEXER   conveyors: one against you, one sideways over a pit → CP1
//   R2 PARSER  drill corridor: wall drills (half-width → full-width,
//              alternating), then rows of floor drills in a wave → CP2
//   R3 LINKER  hydraulic presses on a narrow lane (intro → wave),
//              twist: presses over a conveyor that slows you → CP3
//              combine: sideways conveyor shoving you into wall drills → CP4
//              finale: press-covered stepping blocks → COMMIT gate
// =====================================================================
const DRILL_ROW = (z, offset) =>
  [-2.8, -1.4, 0, 1.4, 2.8].map((x) => ({
    type: "SpinningDrill", pos: [x, 0, z], dir: [0, 1, 0], length: 2.1, radius: 0.45, flush: true,
    period: 2.4, offset, timing: { warn: 0.5, strike: 0.14, hold: 0.7, release: 0.5 },
  }));

const PRESS = (z, offset, period = 3, w = 4.4, d = 2.4) => ({
  type: "HydraulicPress", pos: [0, 0, z], size: [w, d], height: 4.2, period, offset,
});

export default {
  id: "l2",
  stage: 2,
  name: "The Compiler",
  subtitle: "gcc -O3 player.c  // optimising you out",
  killY: -15,
  medals: { gold: 170, silver: 260, bronze: 380 },

  mood: {
    background: 0x07060f,
    fog: [18, 120],
    sky: 0x6c78ff,
    ground: 0x120a24,
    key: 0xe8ecff,
    keyIntensity: 1.15,
    fill: 0.55,
    neon: 0x3d4dff,
  },

  spawn: { pos: [0, 0, 3], yaw: 0 },
  titleCam: { center: [0, 5, -112], radius: [2.5, 38], look: [1.5, 1.5, 12] },

  platforms: [
    // R1 — lexer
    { at: [0, 0, 0], size: [10, 1, 12], type: "neon" },
    { at: [0, 0, -31.5], size: [10, 1, 9], type: "neon" },            // CP1
    // R2 — parser (drill corridor)
    { at: [0, 0, -53], size: [7, 1, 34], type: "neon" },
    // R3 — linker
    { at: [0, 0, -74], size: [12, 1, 8], type: "neon" },              // CP2
    { at: [0, 0, -88.5], size: [4, 1, 21], type: "neon", dangerEdges: true },
    { at: [0, 0, -114], size: [12, 1, 8], type: "neon" },             // CP3
    { at: [0, 0, -134.5], size: [12, 1, 5], type: "neon" },           // CP4
    { at: [0, 0, -140], size: [4, 1, 4], type: "neon" },
    { at: [0, 0, -146], size: [4, 1, 4], type: "neon" },
    { at: [0, 0, -152], size: [4, 1, 4], type: "neon" },
    { at: [0, 0, -160], size: [12, 1, 12], type: "neon" },            // goal floor
  ],

  traps: [
    // ---------- R1: conveyors ----------
    { type: "ConveyorBelt", at: [0, 0, -11.5], size: [4, 0.6, 11], dir: "z", speed: 3.2 },   // against you
    { type: "ConveyorBelt", at: [0, 0, -22], size: [10, 0.6, 5], dir: "x", speed: 2.6 },     // sideways over the pit

    // ---------- R2: drills ----------
    { type: "SpinningDrill", pos: [-3.5, 1.0, -41], dir: [1, 0, 0], length: 4.0, period: 2.6, offset: 0 },
    { type: "SpinningDrill", pos: [3.5, 1.0, -45], dir: [-1, 0, 0], length: 4.0, period: 2.6, offset: 0.5 },
    { type: "SpinningDrill", pos: [-3.5, 1.0, -50], dir: [1, 0, 0], length: 6.8, period: 2.8, offset: 0 },
    { type: "SpinningDrill", pos: [3.5, 1.0, -53.5], dir: [-1, 0, 0], length: 6.8, period: 2.8, offset: 0.5 },
    ...DRILL_ROW(-58.5, 0),
    ...DRILL_ROW(-61.5, 0.8),   // wave travels WITH you (later rows lag)
    ...DRILL_ROW(-64.5, 0.6),

    // ---------- R3: presses ----------
    PRESS(-83, 0),
    PRESS(-89, 0.67),  // each press lags ~1 s: ride the wave
    PRESS(-95, 0.33),
    // twist: presses over a conveyor pushing back at you
    { type: "ConveyorBelt", at: [0, 0, -104.5], size: [4, 0.6, 11], dir: "z", speed: 2.4 },
    PRESS(-101.5, 0.1, 2.8),
    PRESS(-106.5, 0.6, 2.8),

    // combine: sideways conveyor pushes you toward wall drills
    { type: "ConveyorBelt", at: [0, 0, -125], size: [14, 0.6, 12], dir: "x", speed: 2.2 },
    { type: "SpinningDrill", pos: [6, 1.0, -121], dir: [-1, 0, 0], length: 6, period: 2.6, offset: 0 },
    { type: "SpinningDrill", pos: [6, 1.0, -125.5], dir: [-1, 0, 0], length: 6, period: 2.6, offset: 0.35 },
    { type: "SpinningDrill", pos: [6, 1.0, -130], dir: [-1, 0, 0], length: 6, period: 2.6, offset: 0.7 },

    // finale: stepping blocks under alternating presses
    PRESS(-140, 0, 2.8, 4.4, 4.4),
    PRESS(-146, 0.67, 2.8, 4.4, 4.4),
    PRESS(-152, 0.33, 2.8, 4.4, 4.4),
  ],

  checkpoints: [
    { pos: [0, 0, -31.5], yaw: 0, side: 3.6, trigger: [5, 2, 0.8] },
    { pos: [0, 0, -74], yaw: 0, side: 4.5, trigger: [6, 2, 0.8] },
    { pos: [0, 0, -114], yaw: 0, side: 4.5, trigger: [6, 2, 0.8] },
    { pos: [0, 0, -134.5], yaw: 0, side: -4.5, trigger: [6, 2, 0.8] },
  ],

  goal: { pos: [0, 0, -161], width: 11, height: 5 },

  decor: [
    { type: "abyss", y: -45 },
    // R1 lexer hall (closed behind spawn)
    { type: "room", x: [-5, 5], z: [6, -36], floorY: 0, height: 8, bottom: -30, doorFront: 0, doorBack: 7, trim: 0x5a68ff },
    // R2 parser corridor
    { type: "room", x: [-3.5, 3.5], z: [-36, -70], floorY: 0, height: 6, bottom: -30, trim: 0x5a68ff },
    // R3 linker hall
    { type: "room", x: [-6, 6], z: [-70, -166], floorY: 0, height: 10, bottom: -30, doorFront: 7, doorBack: 0, trim: 0x5a68ff },
    // brand inside the chambers
    { type: "banner", pos: [0, 5.4, -165.4], width: 10, variant: "dark" },
    { type: "banner", pos: [0, 5.2, 5.4], width: 8, variant: "dark", rotY: Math.PI },
    { type: "banner", pos: [-5.9, 6.5, -92], width: 12, variant: "dark", rotY: Math.PI / 2 },
    { type: "label", pos: [0, 7.2, -35.3], text: "PARSER", width: 6, mono: true, opacity: 0.8 },
    { type: "label", pos: [0, 8.6, -69.4], text: "LINKER", width: 8, mono: true, opacity: 0.8 },
    { type: "label", pos: [5.9, 7, -100], text: "STAGE 02", width: 10, rotY: -Math.PI / 2, opacity: 0.5 },
    // code-style signs
    {
      type: "sign", pos: [-3.4, 1.9, -4.5], rotY: 0.5, width: 2.8, title: "lexer.c",
      lines: ["// conveyors push you around.", "// blue arrows = belt direction.", "// walk() faster than the pipeline."],
    },
    {
      type: "sign", pos: [-2.3, 2.7, -38.5], rotY: 0.6, width: 2.6, title: "parser.c",
      lines: ["// DRILLS telegraph().", "// glow + grind = incoming.", "// jump() over or wait()."],
    },
    {
      type: "sign", pos: [-2.4, 3.1, -76.5], rotY: 0.45, width: 3, title: "linker.c",
      lines: ["// PRESSES dip + hiss", "// before they slam.", "// never stop under one."],
    },
    {
      type: "sign", pos: [-4.4, 3.1, -116.5], rotY: 0.45, width: 3, title: "optimizer.c",
      lines: ["// the belt pushes you RIGHT", "// into the drills.", "// hug the LEFT wall."],
    },
  ],
};
