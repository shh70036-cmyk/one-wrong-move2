// =====================================================================
// save.js — settings + progress persistence (localStorage, fail-safe).
// If storage is blocked (private mode, file://), the game keeps working
// with in-memory values.
// =====================================================================
import { DEFAULT_SETTINGS } from "./config.js";

const KEY_SETTINGS = "owm.settings.v1";
const KEY_PROGRESS = "owm.progress.v1";

const MEDAL_RANK = { gold: 3, silver: 2, bronze: 1 };

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — ignore */
  }
}

/** Medal for a finish time given { gold, silver, bronze } targets (seconds). */
export function medalFor(time, medals) {
  if (!medals || time == null) return null;
  if (time <= medals.gold) return "gold";
  if (time <= medals.silver) return "silver";
  if (time <= medals.bronze) return "bronze";
  return null;
}

export const Save = {
  settings: { ...DEFAULT_SETTINGS, ...readJSON(KEY_SETTINGS, {}) },
  progress: {
    unlocked: 1,     // highest stage number unlocked
    levels: {},      // id -> { completed, bestTime, deaths, medal, lastTime, lastDeaths }
    ...readJSON(KEY_PROGRESS, {}),
  },

  saveSettings() {
    writeJSON(KEY_SETTINGS, this.settings);
  },

  saveProgress() {
    writeJSON(KEY_PROGRESS, this.progress);
  },

  /** Record a finished run. Keeps best time / fewest deaths / best medal / best coins. */
  recordLevel(id, time, deaths, medals, coinInfo = null) {
    const prev = this.progress.levels[id] || {};
    const best = prev.bestTime == null ? time : Math.min(prev.bestTime, time);
    const medal = medalFor(time, medals);
    const bestMedal = (MEDAL_RANK[medal] || 0) > (MEDAL_RANK[prev.medal] || 0) ? medal : prev.medal || null;
    const bestCoins = coinInfo ? Math.max(prev.bestCoins || 0, coinInfo.coins || 0) : prev.bestCoins || 0;
    const coinsTotal = coinInfo ? coinInfo.coinsTotal : prev.coinsTotal || 0;
    const allCoins = !!(prev.allCoins || (coinInfo && coinInfo.allCoins));
    this.progress.levels[id] = {
      completed: true,
      bestTime: best,
      deaths: prev.deaths == null ? deaths : Math.min(prev.deaths, deaths),
      medal: bestMedal,
      bestCoins,
      coinsTotal,
      allCoins,
      lastTime: time,
      lastDeaths: deaths,
    };
    this.saveProgress();
    return { isBest: best === time, medal };
  },

  resetProgress() {
    this.progress = { unlocked: 1, levels: {} };
    this.saveProgress();
  },
};
