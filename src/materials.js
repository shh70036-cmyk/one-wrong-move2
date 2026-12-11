// =====================================================================
// materials.js — brand-driven materials & procedural textures.
//
// Visual language (consistent in every level):
//   SAFE       → light neutral panels with a subtle grid
//   DANGER     → magenta ACCENT glow + accent/dark hazard stripes
//   CHECKPOINT → electric-blue PRIMARY glow + Start Coding Club logo
// =====================================================================
import * as THREE from "three";
import { BRAND } from "./config.js";

const images = {}; // preloaded logo images (or null if they failed)

/** Load an image; resolves to null on failure (the game must never break). */
function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Preload brand images + fonts (called by the loading screen). */
export async function preloadAssets(onProgress) {
  const urls = { logo: BRAND.logo, icon: BRAND.logoIcon, white: BRAND.logoWhite, iconWhite: BRAND.logoIconWhite };
  const keys = Object.keys(urls);
  let done = 0;
  await Promise.all(
    keys.map(async (k) => {
      images[k] = await loadImage(urls[k]);
      onProgress && onProgress(++done / (keys.length + 1));
    }),
  );
  // Fonts are needed before drawing text on canvases.
  if (document.fonts && document.fonts.load) {
    const fontLoads = Promise.all([
      document.fonts.load("800 64px 'Montserrat'"),
      document.fonts.load("700 32px 'JetBrains Mono'"),
      document.fonts.load("400 32px 'JetBrains Mono'"),
    ]).catch(() => {});
    await Promise.race([fontLoads, new Promise((r) => setTimeout(r, 2500))]);
  }
  onProgress && onProgress(1);
  return images;
}

export function getImage(key) {
  return images[key] || null;
}

// ---------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(c, { repeat = false, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

const hex = (n) => "#" + n.toString(16).padStart(6, "0");

/** Diagonal hazard stripes in brand ACCENT + DARK. */
function hazardCanvas() {
  const c = canvas(256, 256);
  const g = c.getContext("2d");
  g.fillStyle = hex(BRAND.dark);
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = hex(BRAND.accent);
  for (let i = -256; i < 512; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 32, 0);
    g.lineTo(i + 32 + 256, 256);
    g.lineTo(i + 256, 256);
    g.closePath();
    g.fill();
  }
  return c;
}

/** Light floor panel with grid lines (1 tile = 1 metre). */
function gridCanvas() {
  const c = canvas(256, 256);
  const g = c.getContext("2d");
  g.fillStyle = "#e4e5ee";
  g.fillRect(0, 0, 256, 256);
  // subtle panel noise
  for (let i = 0; i < 900; i++) {
    const v = 215 + Math.floor(Math.random() * 25);
    g.fillStyle = `rgba(${v},${v},${v + 8},0.35)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  g.strokeStyle = "rgba(40,40,70,0.28)";
  g.lineWidth = 4;
  g.strokeRect(2, 2, 252, 252);
  g.strokeStyle = "rgba(40,40,70,0.10)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(128, 256);
  g.moveTo(0, 128);
  g.lineTo(256, 128);
  g.stroke();
  // corner bolts
  g.fillStyle = "rgba(60,60,90,0.45)";
  [[14, 14], [242, 14], [14, 242], [242, 242]].forEach(([x, y]) => {
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  });
  return c;
}

/** Dark brushed metal for machine bodies. */
function metalCanvas() {
  const c = canvas(256, 256);
  const g = c.getContext("2d");
  g.fillStyle = "#3a3b48";
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 50 + Math.floor(Math.random() * 18);
    g.fillStyle = `rgba(${v},${v},${v + 12},0.5)`;
    g.fillRect(0, y, 256, 1);
  }
  return c;
}

/** Glowing grid for the abyss floor far below. */
function abyssCanvas() {
  const c = canvas(256, 256);
  const g = c.getContext("2d");
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = hex(BRAND.secondary);
  g.lineWidth = 3;
  g.strokeRect(0, 0, 256, 256);
  return c;
}

// ---------------------------------------------------------------------
// Logo textures (with styled-text fallback when the PNG is missing)
// ---------------------------------------------------------------------
function fallbackLogoCanvas(dark) {
  const c = canvas(1024, 320);
  const g = c.getContext("2d");
  g.clearRect(0, 0, 1024, 320);
  // play-triangle mark
  const grad = g.createLinearGradient(0, 0, 260, 320);
  grad.addColorStop(0, hex(BRAND.accent));
  grad.addColorStop(1, hex(BRAND.secondary));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(150, 160, 130, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hex(BRAND.primary);
  g.beginPath();
  g.moveTo(105, 80);
  g.lineTo(230, 160);
  g.lineTo(105, 240);
  g.closePath();
  g.fill();
  g.fillStyle = dark ? "#ffffff" : hex(BRAND.dark);
  g.font = `800 92px ${BRAND.fontHeading}`;
  g.textBaseline = "middle";
  g.fillText("Start Coding Club", 310, 165);
  return c;
}

/**
 * Brand lockup on a canvas.
 * variant: 'light' (colour logo on light panel), 'dark' (white logo on gradient),
 *          'icon' (colour icon only, transparent)
 */
export function logoTexture(variant = "light") {
  if (variant === "icon") {
    const img = images.icon;
    if (img) {
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    }
    const c = canvas(512, 512);
    const g = c.getContext("2d");
    const fb = fallbackLogoCanvas(true);
    g.drawImage(fb, 0, 0, 320, 320, 0, 0, 512, 512);
    return toTexture(c);
  }

  const W = 2048, H = 640;
  const c = canvas(W, H);
  const g = c.getContext("2d");
  if (variant === "dark") {
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, hex(BRAND.accent));
    grad.addColorStop(0.55, hex(BRAND.secondary));
    grad.addColorStop(1, hex(BRAND.primary));
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = hex(BRAND.light);
    g.fillRect(0, 0, W, H);
  }
  const img = variant === "dark" ? images.white : images.logo;
  if (img) {
    const ratio = img.width / img.height;
    const h = H * 0.72;
    const w = Math.min(W * 0.86, h * ratio);
    const hh = w / ratio;
    g.drawImage(img, (W - w) / 2, (H - hh) / 2, w, hh);
  } else {
    const fb = fallbackLogoCanvas(variant === "dark");
    g.drawImage(fb, (W - 1600) / 2, (H - 500) / 2, 1600, 500);
  }
  return toTexture(c);
}

/**
 * Code-style sign texture. Lines can contain simple markup:
 *   "//" comments are dimmed, words ending in () are tinted primary,
 *   ALLCAPS words are tinted accent.
 */
export function signTexture(lines, { width = 1024, title = null } = {}) {
  const lineH = 64;
  const pad = 48;
  const H = pad * 2 + lines.length * lineH + (title ? 70 : 0);
  const c = canvas(width, H);
  const g = c.getContext("2d");
  g.fillStyle = "rgba(10,10,18,0.92)";
  g.fillRect(0, 0, width, H);
  // brand bar
  const grad = g.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, hex(BRAND.accent));
  grad.addColorStop(0.5, hex(BRAND.secondary));
  grad.addColorStop(1, hex(BRAND.primary));
  g.fillStyle = grad;
  g.fillRect(0, 0, width, 10);
  g.strokeStyle = "rgba(255,255,255,0.12)";
  g.lineWidth = 4;
  g.strokeRect(2, 2, width - 4, H - 4);

  let y = pad + 36;
  if (title) {
    g.font = `700 34px ${BRAND.fontMono}`;
    g.fillStyle = "rgba(255,255,255,0.45)";
    g.fillText(title, pad, y);
    y += 70;
  }
  g.font = `500 40px ${BRAND.fontMono}`;
  for (const line of lines) {
    let x = pad;
    if (line.trim().startsWith("//")) {
      g.fillStyle = "#8a8fb5";
      g.fillText(line, x, y);
    } else {
      for (const word of line.split(/(\s+)/)) {
        if (/\(\)/.test(word)) g.fillStyle = "#6b78ff";
        else if (/^[A-Z]{2,}/.test(word)) g.fillStyle = hex(BRAND.accent);
        else g.fillStyle = "#f2f2f7";
        g.fillText(word, x, y);
        x += g.measureText(word).width;
      }
    }
    y += lineH;
  }
  return { texture: toTexture(c), aspect: width / H };
}

/** Big bold label (e.g. "COMMIT", "STAGE 00"). */
export function labelTexture(text, { color = "#ffffff", bg = null, font = BRAND.fontHeading, weight = 800, w = 1024, h = 256 } = {}) {
  const c = canvas(w, h);
  const g = c.getContext("2d");
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }
  g.fillStyle = color;
  let size = h * 0.62;
  g.font = `${weight} ${size}px ${font}`;
  while (g.measureText(text).width > w * 0.9 && size > 10) {
    size -= 4;
    g.font = `${weight} ${size}px ${font}`;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + size * 0.04);
  return toTexture(c);
}

// ---------------------------------------------------------------------
// Shared material library (created once after preload)
// ---------------------------------------------------------------------
export const M = {};

export function buildMaterials() {
  const gridTex = toTexture(gridCanvas(), { repeat: true });
  const hazardTex = toTexture(hazardCanvas(), { repeat: true });
  const metalTex = toTexture(metalCanvas(), { repeat: true });
  const abyssTex = toTexture(abyssCanvas(), { repeat: true });
  abyssTex.repeat.set(80, 80);

  M.textures = { grid: gridTex, hazard: hazardTex, metal: metalTex };

  M.metalDark = new THREE.MeshStandardMaterial({ color: 0x2b2c38, metalness: 0.85, roughness: 0.38, map: metalTex });
  M.metalMid = new THREE.MeshStandardMaterial({ color: 0x5a5c6e, metalness: 0.9, roughness: 0.3 });
  M.metalBright = new THREE.MeshStandardMaterial({ color: 0xb8bac8, metalness: 1.0, roughness: 0.22 });
  M.platformSide = new THREE.MeshStandardMaterial({ color: 0x41435a, metalness: 0.6, roughness: 0.45 });
  M.violetMetal = new THREE.MeshStandardMaterial({ color: BRAND.secondary, metalness: 0.7, roughness: 0.35, emissive: BRAND.secondary, emissiveIntensity: 0.12 });

  M.hazard = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: hazardTex, metalness: 0.4, roughness: 0.45,
    emissive: 0xffffff, emissiveMap: hazardTex, emissiveIntensity: 0.35,
  });
  M.dangerGlow = new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 2.2, roughness: 0.4 });
  M.primaryGlow = new THREE.MeshStandardMaterial({ color: BRAND.primary, emissive: BRAND.primary, emissiveIntensity: 2.6, roughness: 0.4 });
  M.primaryDim = new THREE.MeshStandardMaterial({ color: 0x1a2380, emissive: BRAND.primary, emissiveIntensity: 0.5, roughness: 0.4 });
  M.violetGlow = new THREE.MeshStandardMaterial({ color: BRAND.secondary, emissive: BRAND.secondary, emissiveIntensity: 1.6 });
  M.whiteGlow = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2 });
  M.abyss = new THREE.MeshBasicMaterial({ map: abyssTex, color: 0x9a7cff, fog: true });

  // mark all shared so level disposal leaves them alone
  Object.values(M).forEach((m) => m && m.isMaterial && (m.userData.shared = true));
  return M;
}

// ---------------------------------------------------------------------
// Neon chamber textures (dark glossy tiles with glowing grid seams)
// ---------------------------------------------------------------------
function neonTileCanvases() {
  const S = 256;
  const base = canvas(S, S), glow = canvas(S, S);
  const b = base.getContext("2d"), e = glow.getContext("2d");
  const grad = b.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, "#2a2c3c");
  grad.addColorStop(1, "#1c1d29");
  b.fillStyle = grad;
  b.fillRect(0, 0, S, S);
  // inner bevel
  b.strokeStyle = "rgba(255,255,255,0.06)";
  b.lineWidth = 6;
  b.strokeRect(14, 14, S - 28, S - 28);
  b.fillStyle = "#9aa4ff";
  b.fillRect(0, 0, S, 6);
  b.fillRect(0, 0, 6, S);
  // emissive: glowing seam lines only
  e.fillStyle = "#000";
  e.fillRect(0, 0, S, S);
  e.fillStyle = "#fff";
  e.fillRect(0, 0, S, 5);
  e.fillRect(0, 0, 5, S);
  e.fillStyle = "rgba(255,255,255,0.25)";
  e.fillRect(0, 5, S, 4);
  e.fillRect(5, 0, 4, S);
  return { base, glow };
}

function wallPanelCanvases() {
  const W = 256, H = 512;
  const base = canvas(W, H), glow = canvas(W, H);
  const b = base.getContext("2d"), e = glow.getContext("2d");
  b.fillStyle = "#2b2d3b";
  b.fillRect(0, 0, W, H);
  b.fillStyle = "#232431";
  b.fillRect(12, 12, W - 24, H * 0.55);
  b.fillRect(12, H * 0.62, W - 24, H * 0.33);
  b.strokeStyle = "rgba(255,255,255,0.07)";
  b.lineWidth = 3;
  b.strokeRect(12, 12, W - 24, H * 0.55);
  b.strokeRect(12, H * 0.62, W - 24, H * 0.33);
  b.fillStyle = "#0e0f16";
  b.fillRect(0, 0, 4, H);
  e.fillStyle = "#000";
  e.fillRect(0, 0, W, H);
  // horizontal light strip in each panel
  e.fillStyle = "#fff";
  e.fillRect(30, H * 0.585, W - 60, 6);
  b.fillStyle = "#cfd4ff";
  b.fillRect(30, H * 0.585, W - 60, 6);
  return { base, glow };
}

function beltCanvas() {
  const c = canvas(128, 256);
  const g = c.getContext("2d");
  g.fillStyle = "#121219";
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = "#1b1c26";
  for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 128, 8);
  // chevrons point toward -V (texture scrolls with the belt)
  g.strokeStyle = hex(BRAND.primary);
  g.lineWidth = 12;
  for (let y = 40; y < 256; y += 128) {
    g.beginPath();
    g.moveTo(24, y + 30);
    g.lineTo(64, y - 10);
    g.lineTo(104, y + 30);
    g.stroke();
  }
  return c;
}

function crackedCanvas() {
  const c = canvas(256, 256);
  const g = c.getContext("2d");
  g.fillStyle = "#b9b0d4";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = hex(BRAND.secondary);
  g.lineWidth = 10;
  g.strokeRect(5, 5, 246, 246);
  // deterministic crack pattern
  g.strokeStyle = "rgba(40,10,80,0.75)";
  g.lineWidth = 3;
  const cracks = [[128, 128, 30, 20, 60, 10, 20], [128, 128, 230, 60, 200, 120, 250], [128, 128, 90, 240, 40, 200, 10], [128, 128, 240, 230, 180, 170, 250]];
  for (const [x0, y0, x1, y1, x2, y2, x3] of cracks) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x2, y2);
    g.lineTo(x1, y1);
    g.lineTo(x3, (y1 + y2) / 2);
    g.stroke();
  }
  g.font = `700 22px ${BRAND.fontMono}`;
  g.fillStyle = "rgba(60,10,110,0.8)";
  g.fillText("@deprecated", 50, 240);
  return c;
}

const _neonCache = new Map();
/** Glossy dark tile floor with glowing seams (1 tile = 2 m). */
export function neonFloorMaterial(w, d, color = 0x4f5cff) {
  const key = `${w}_${d}_${color}`;
  if (_neonCache.has(key)) return _neonCache.get(key);
  if (!M._neon) {
    const { base, glow } = neonTileCanvases();
    M._neon = { base: toTexture(base, { repeat: true }), glow: toTexture(glow, { repeat: true }) };
  }
  const map = M._neon.base.clone();
  const em = M._neon.glow.clone();
  map.repeat.set(w / 2, d / 2);
  em.repeat.set(w / 2, d / 2);
  map.needsUpdate = em.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({
    map, emissiveMap: em, emissive: color, emissiveIntensity: 1.6, metalness: 0.55, roughness: 0.28,
  });
  m.userData.shared = true;
  _neonCache.set(key, m);
  return m;
}

const _wallCache = new Map();
/** Sci-fi wall panels (panel = 2 m wide, 4 m tall). */
export function wallPanelMaterial(w, h, color = 0x9aa4ff) {
  const key = `${w}_${h}_${color}`;
  if (_wallCache.has(key)) return _wallCache.get(key);
  if (!M._wall) {
    const { base, glow } = wallPanelCanvases();
    M._wall = { base: toTexture(base, { repeat: true }), glow: toTexture(glow, { repeat: true }) };
  }
  const map = M._wall.base.clone();
  const em = M._wall.glow.clone();
  map.repeat.set(w / 2, h / 4);
  em.repeat.set(w / 2, h / 4);
  map.needsUpdate = em.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({
    map, emissiveMap: em, emissive: color, emissiveIntensity: 1.3, metalness: 0.6, roughness: 0.4,
  });
  m.userData.shared = true;
  _wallCache.set(key, m);
  return m;
}

/** Conveyor belt material — caller animates map.offset. Not shared. */
export function beltMaterial(w, d) {
  if (!M._belt) M._belt = toTexture(beltCanvas(), { repeat: true });
  const map = M._belt.clone();
  map.repeat.set(Math.max(1, Math.round(w / 2)), d / 2);
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.7,
  });
}

/** Collapsing ("deprecated") panel — per instance so it can flash. */
export function crackedMaterial() {
  if (!M._crack) M._crack = toTexture(crackedCanvas());
  return new THREE.MeshStandardMaterial({
    map: M._crack, emissive: BRAND.secondary, emissiveIntensity: 0.15, metalness: 0.2, roughness: 0.6,
  });
}

/** Light grid "safe" material, cached per tile repeat. */
const _safeCache = new Map();
export function safeTopMaterial(rx, rz) {
  const key = `${rx.toFixed(2)}_${rz.toFixed(2)}`;
  if (_safeCache.has(key)) return _safeCache.get(key);
  const t = M.textures.grid.clone();
  t.repeat.set(rx, rz);
  t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ color: 0xb4b6c4, map: t, metalness: 0.1, roughness: 0.72 });
  m.userData.shared = true;
  _safeCache.set(key, m);
  return m;
}
