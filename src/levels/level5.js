// =====================================================================
// LEVEL 5 — "Firewall"
// Dark chambers, accent glow everywhere. New: lasers, flame jets,
// crusher walls.
//
//   R1 PORT SCAN   lasers: blink gate (intro) → sweeping beam → double
//                  gate (wave) → twist: a low beam to SLIDE under and a
//                  low beam to JUMP over → sweep + blink combo          → CP1
//   R2 FIREWALL    flame jets: floor row (intro) → wall flames → wave of
//                  three rows                                          → CP2
//                  crusher walls: intro → pair
//   R3 DMZ         combine on a bridge over the void: crusher + sweeping
//                  laser + flame row                                   → CP3, CP4
//                  final hall: wide crusher, flame row, laser gate,
//                  sweep → COMMIT
// =====================================================================

const BEAMS3 = [0.35, 0.95, 1.55];
const GATE = (z, half, period, offset = 0, onTime = 1.3) => ({
  type: "LaserGrid", mode: "blink", from: [-half, 0, z], to: [half, 0, z], beams: BEAMS3, period, offset, onTime, warnTime: 0.6,
});
const SWEEP = (z, half, period, offset = 0, y = 0) => ({
  type: "LaserGrid", mode: "sweep", from: [-half, y, z], to: [half, y, z], sweep: { min: 0.35, max: 2.1 }, period, offset,
});
const STATIC = (z, half, h) => ({ type: "LaserGrid", mode: "static", from: [-half, 0, z], to: [half, 0, z], beams: [h], postHeight: 2.4 });
const FLAMES = (z, xs, period, offset = 0, y = 0) =>
  xs.map((x) => ({ type: "FlameJet", pos: [x, y, z], dir: [0, 1, 0], length: 3, radius: 0.6, period, offset, warn: 0.75, burn: 1.1 }));
const ROW5 = [-3.2, -1.6, 0, 1.6, 3.2];
const ROW7 = [-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8];

export default {
  id: "l5",
  stage: 5,
  name: "Firewall",
  subtitle: "iptables -A INPUT -j DROP  // that means you",
  killY: -15,
  abilities: { slide: true },
  medals: { gold: 150, silver: 230, bronze: 340 },

  mood: {
    background: 0x050309,
    fog: [14, 95],
    sky: 0x5a3a8a,
    ground: 0x14051c,
    key: 0xffd8f4,
    keyIntensity: 0.8,
    fill: 0.42,
    neon: 0x4f5cff,
  },

  spawn: { pos: [0, 0, 3], yaw: 0 },
  titleCam: { center: [0, 4, -145], radius: [3, 12], look: [2, 1.5, 8] },

  platforms: [
    { at: [0, 0, 0], size: [10, 1, 12], type: "neon" },     // R1 start (z 6 → -6)
    { at: [0, 0, -28], size: [10, 1, 44], type: "neon" },   // R1 floor (-6 → -50)
    { at: [0, 0, -75], size: [8, 1, 50], type: "neon" },    // R2 floor (-50 → -100)
    { at: [0, 0, -104], size: [12, 1, 8], type: "neon" },   // R3 CP3 pad
    { at: [0, 0, -118], size: [3, 1, 20], type: "neon", dangerEdges: true }, // bridge
    { at: [0, 0, -131], size: [12, 1, 6], type: "neon" },   // CP4 pad
    { at: [0, 0, -147], size: [12, 1, 26], type: "neon" },  // final hall
  ],

  traps: [
    // ---------- R1: lasers ----------
    GATE(-10, 4.6, 3.0, 0, 1.4),
    SWEEP(-17, 4.6, 3.2),
    GATE(-24, 4.6, 2.8, 0, 1.2),
    GATE(-26.5, 4.6, 2.8, 0.88, 1.2),     // lags the first gate: walk through right behind it
    STATIC(-32, 4.6, 1.35),               // slide (or crouch) under
    STATIC(-36, 4.6, 0.45),               // jump over
    SWEEP(-40, 4.6, 3.0, 0.25),
    GATE(-43, 4.6, 3.0, 0.5, 1.3),

    // ---------- R2: flames ----------
    ...FLAMES(-55, ROW5, 3.0, 0),
    { type: "FlameJet", pos: [-4, 1.0, -61], dir: [1, 0, 0], length: 4.4, radius: 0.55, period: 2.8, offset: 0, warn: 0.75, burn: 1.1 },
    { type: "FlameJet", pos: [4, 1.0, -64.5], dir: [-1, 0, 0], length: 4.4, radius: 0.55, period: 2.8, offset: 0.5, warn: 0.75, burn: 1.1 },
    ...FLAMES(-70, ROW5, 3.0, 0),
    ...FLAMES(-73, ROW5, 3.0, 0.83),      // wave: each row lags ~0.5 s
    ...FLAMES(-76, ROW5, 3.0, 0.67),
    // crushers
    { type: "CrusherWalls", pos: [0, 0, -88], gap: 7.6, depth: 2.5, height: 3.6, period: 3.4, offset: 0 },
    { type: "CrusherWalls", pos: [0, 0, -94], gap: 7.6, depth: 2.5, height: 3.6, period: 3.4, offset: 0.71 },

    // ---------- R3: DMZ ----------
    // (all on one 3 s rhythm, offsets tuned so a clean run-through exists
    //  every cycle — and there's a safe spot to wait between each hazard)
    { type: "CrusherWalls", pos: [0, 0, -113], gap: 3.2, depth: 2, height: 3.4, period: 3.0, offset: 0 },
    SWEEP(-119, 2.2, 3.0, 0),
    ...FLAMES(-124, [-1, 0, 1], 3.0, 0),
    // final hall
    { type: "CrusherWalls", pos: [0, 0, -139], gap: 11.6, depth: 2.5, height: 3.6, period: 3.0, offset: 0 },
    ...FLAMES(-144, ROW7, 3.0, 0),
    GATE(-149, 5.6, 3.0, 0, 1.2),
    SWEEP(-152.5, 5.6, 3.0, 0.5),
  ],

  checkpoints: [
    { pos: [0, 0, -46.5], yaw: 0, side: 3.6, trigger: [5, 2, 0.8] },
    { pos: [0, 0, -81.5], yaw: 0, side: 2.8, trigger: [4, 2, 0.8] },
    { pos: [0, 0, -104], yaw: 0, side: 4.5, trigger: [6, 2, 0.8] },
    { pos: [0, 0, -131], yaw: 0, side: 4.5, trigger: [6, 2, 0.8] },
  ],

  goal: { pos: [0, 0, -157], width: 11, height: 5 },

  decor: [
    { type: "abyss", y: -45 },
    // R1 port scan (closed behind spawn)
    { type: "room", x: [-5, 5], z: [6, -50], floorY: 0, height: 7, bottom: -30, doorFront: 0, doorBack: 8, trim: 0xd317db, panel: 0xff7bff },
    // R2 firewall
    { type: "room", x: [-4, 4], z: [-50, -100], floorY: 0, height: 7, bottom: -30, trim: 0xd317db, panel: 0xff7bff },
    // R3 DMZ
    { type: "room", x: [-6, 6], z: [-100, -160], floorY: 0, height: 9, bottom: -30, doorFront: 8, doorBack: 0, trim: 0xd317db, panel: 0xff7bff },
    // brand
    { type: "banner", pos: [0, 4.2, 5.4], width: 8, variant: "dark", rotY: Math.PI },
    { type: "banner", pos: [0, 6.2, -159.4], width: 10, variant: "dark" },
    { type: "banner", pos: [-5.9, 5.5, -146], width: 12, variant: "dark", rotY: Math.PI / 2 },
    { type: "label", pos: [0, 5.8, -49.4], text: "FIREWALL", width: 7, mono: true, opacity: 0.85, color: "#ff8bff" },
    { type: "label", pos: [0, 7.7, -99.4], text: "DMZ", width: 6, mono: true, opacity: 0.85, color: "#ff8bff" },
    { type: "label", pos: [5.9, 6, -120], text: "STAGE 05", width: 10, rotY: -Math.PI / 2, opacity: 0.5 },
    // signs
    {
      type: "sign", pos: [-3.4, 1.9, -4.2], rotY: 0.5, width: 2.8, title: "portscan.sh",
      lines: ["// LASERS flicker before they fire.", "// thin flicker = 0.6s warning.", "// solid beam = solid death."],
    },
    {
      type: "sign", pos: [3.6, 2.6, -29.5], rotY: -0.5, width: 2.6, title: "packet.sh",
      lines: ["// low beam: SHIFT + C slide()", "// lower beam: jump() over"],
    },
    {
      type: "sign", pos: [-2.6, 2.6, -51.5], rotY: 0.5, width: 2.6, title: "firewall.sh",
      lines: ["// FLAME JETS hiss first.", "// pilot flame = get ready.", "// the rows burn in a wave."],
    },
    {
      type: "sign", pos: [2.6, 2.6, -84], rotY: -0.5, width: 2.6, title: "crusher.sh",
      lines: ["// the walls twitch + clatter", "// before they close.", "// never be between them."],
    },
  ],
};
