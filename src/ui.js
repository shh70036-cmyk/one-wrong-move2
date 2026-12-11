// =====================================================================
// ui.js — HTML/CSS overlay: menus, HUD, death + results screens.
// Pure view layer: it raises actions through `handlers` and never
// touches game state directly.
// =====================================================================
import { Save } from "./save.js";
import { audio } from "./audio.js";

const $ = (id) => document.getElementById(id);

/** Small medal chip element (gold / silver / bronze / none). */
function medalChip(medal, text) {
  const el = document.createElement("span");
  el.className = `medal ${medal || "none"}`;
  el.textContent = text ?? (medal ? medal.toUpperCase() : "NO MEDAL");
  return el;
}

/** Medal target times for a level, e.g. "gold < 02:30 · silver < 04:00 …". */
export function medalTargets(m) {
  if (!m) return "";
  const f = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  return `gold < ${f(m.gold)} · silver < ${f(m.silver)} · bronze < ${f(m.bronze)}`;
}

/** "mm:ss.cc" */
export function formatTime(t) {
  if (t == null || !isFinite(t)) return "—";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const c = Math.floor((t * 100) % 100);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

// Level-select catalogue (campaign order). `available` = built in this phase.
export const LEVEL_CATALOG = [
  { id: "l1", stage: 1, name: "Hello World", sub: "hammers · @deprecated floors · floor blades", available: true },
  { id: "l2", stage: 2, name: "The Compiler", sub: "conveyors · drills · presses", available: true },
  { id: "l3", stage: 3, name: "Stack Overflow", sub: "vertical climb · crates · pistons · slide", available: true },
  { id: "l4", stage: 4, name: "Memory Leak", sub: "data flood · dissolving floors · saws", available: true },
  { id: "l5", stage: 5, name: "Firewall", sub: "lasers · flame jets · crusher walls", available: true },
  { id: "l6", stage: 6, name: "Production Deploy", sub: "everything · timed deploy windows", available: true },
  { id: "test", stage: 0, name: "Test Chamber", sub: "practice room", available: true, practice: true },
];

export class UI {
  constructor(handlers) {
    this.h = handlers;
    this.current = "loading";
    this.backTarget = "title";
    this._toastTimer = 0;
    this._introTimer = 0;
    this._crossFlash = 0;
    this._crossClass = "";

    this._setupLogoFallbacks();
    this._wireButtons();
    this._wireSettings();
  }

  // ------------------------------------------------------------------
  _setupLogoFallbacks() {
    // If a logo PNG fails, swap it for styled brand text — never a broken image.
    document.querySelectorAll("img[data-fallback]").forEach((img) => {
      const swap = () => {
        const span = document.createElement("span");
        span.className = "logo-fallback";
        span.textContent = img.dataset.fallback;
        img.replaceWith(span);
      };
      if (img.complete && img.naturalWidth === 0) swap();
      else img.addEventListener("error", swap, { once: true });
    });
  }

  _wireButtons() {
    document.querySelectorAll("#ui [data-action]").forEach((btn) => {
      btn.addEventListener("mouseenter", () => audio.uiHover());
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        audio.init();
        audio.uiClick();
        this._action(btn.dataset.action);
      });
    });
  }

  _action(a) {
    switch (a) {
      case "play": return this.h.onPlay(null);
      case "levels": this.renderLevelCards(); return this.show("levels");
      case "settings":
        this.backTarget = this.current === "pause" ? "pause" : "title";
        this.syncSettings();
        return this.show("settings");
      case "credits": this.backTarget = "title"; return this.show("credits");
      case "back":
        if (this.current === "settings") return this.show(this.backTarget);
        this.h.onTitle?.(); // make sure the game itself is back in title mode
        return this.show("title");
      case "resume": return this.h.onResume();
      case "restart-cp": return this.h.onRestartCheckpoint();
      case "restart-level": return this.h.onRestartLevel();
      case "quit": return this.h.onQuit();
      case "next": return this.h.onNext();
    }
  }

  _wireSettings() {
    const s = Save.settings;
    const bind = (id, key, fmt, parse = parseFloat) => {
      const el = $(id);
      const out = $(id.replace("set-", "out-"));
      el.addEventListener("input", () => {
        s[key] = parse(el.value);
        if (out) out.textContent = fmt(s[key]);
        Save.saveSettings();
        this.h.onSettingsChange(s);
      });
    };
    bind("set-sens", "sensitivity", (v) => v.toFixed(2) + "×");
    bind("set-fov", "fov", (v) => v + "°", (v) => parseInt(v, 10));
    bind("set-vol", "volume", (v) => Math.round(v * 100) + "%");
    for (const [id, key] of [
      ["set-invert", "invertY"],
      ["set-timer", "showTimer"],
      ["set-fps", "showFps"],
      ["set-autosprint", "autoSprint"],
    ]) {
      $(id).addEventListener("change", () => {
        s[key] = $(id).checked;
        Save.saveSettings();
        this.h.onSettingsChange(s);
      });
    }
    $("set-quality").addEventListener("change", () => {
      s.quality = $("set-quality").value;
      Save.saveSettings();
      this.h.onSettingsChange(s);
    });
    // two-click confirm for wiping progress (no blocking browser dialogs)
    const reset = $("btn-reset");
    reset.addEventListener("click", (e) => {
      e.stopPropagation();
      audio.init();
      audio.uiClick();
      if (reset.dataset.armed) {
        Save.resetProgress();
        reset.textContent = "Progress wiped (rm -rf saves/)";
        delete reset.dataset.armed;
      } else {
        reset.dataset.armed = "1";
        reset.textContent = "Click again to confirm";
        setTimeout(() => {
          if (reset.dataset.armed) {
            delete reset.dataset.armed;
            reset.textContent = "Reset progress";
          }
        }, 3000);
      }
    });
  }

  syncSettings() {
    const s = Save.settings;
    $("set-sens").value = s.sensitivity;
    $("out-sens").textContent = s.sensitivity.toFixed(2) + "×";
    $("set-fov").value = s.fov;
    $("out-fov").textContent = s.fov + "°";
    $("set-vol").value = s.volume;
    $("out-vol").textContent = Math.round(s.volume * 100) + "%";
    $("set-invert").checked = !!s.invertY;
    $("set-timer").checked = s.showTimer !== false;
    $("set-fps").checked = s.showFps !== false;
    $("set-autosprint").checked = !!s.autoSprint;
    $("set-quality").value = s.quality || "auto";
    $("btn-reset").textContent = "Reset progress";
    delete $("btn-reset").dataset.armed;
  }

  renderLevelCards() {
    const wrap = $("level-cards");
    wrap.innerHTML = "";
    const unlocked = Save.progress.unlocked || 1;
    for (const lv of LEVEL_CATALOG) {
      const rec = Save.progress.levels[lv.id];
      const btn = document.createElement("button");
      btn.className = "card";
      const open = lv.available && (lv.practice || lv.stage <= unlocked);
      btn.disabled = !open;
      const num = lv.practice ? "PRACTICE" : `STAGE ${String(lv.stage).padStart(2, "0")}`;
      const meta = !lv.available
        ? "🔒 compiling in a later build"
        : !open
          ? "🔒 finish the previous stage"
          : rec
            ? `✓ best ${formatTime(rec.bestTime)} · ${rec.deaths} deaths${rec.coinsTotal ? ` · ◆ ${rec.bestCoins || 0}/${rec.coinsTotal}${rec.allCoins ? " ★" : ""}` : ""}`
            : "not attempted";
      btn.innerHTML = `<div class="num">${num}</div><div class="name"></div><div class="meta"></div>`;
      btn.querySelector(".name").textContent = lv.name;
      btn.querySelector(".meta").textContent = `${lv.sub} — ${meta}`;
      if (open && !lv.practice) {
        btn.appendChild(medalChip(rec?.medal, rec?.medal ? rec.medal.toUpperCase() : rec ? "NO MEDAL" : "—"));
        const tg = document.createElement("div");
        tg.className = "meta";
        tg.style.marginTop = "6px";
        tg.textContent = medalTargets(this.h.getMedals?.(lv.id));
        btn.appendChild(tg);
      }
      if (open) {
        btn.addEventListener("mouseenter", () => audio.uiHover());
        btn.addEventListener("click", () => {
          audio.init();
          audio.uiClick();
          this.h.onPlay(lv.id);
        });
      }
      wrap.appendChild(btn);
    }
  }

  // ------------------------------------------------------------------
  // screens
  // ------------------------------------------------------------------
  show(name) {
    this.current = name;
    document.querySelectorAll("#ui .screen").forEach((el) => el.classList.toggle("active", el.id === `screen-${name}`));
    $("hud").classList.toggle("active", name === "hud" || name === "pause");
  }

  setLoading(p, text) {
    $("load-fill").style.width = `${Math.round(p * 100)}%`;
    if (text) $("load-text").textContent = text;
  }

  // ------------------------------------------------------------------
  // HUD
  // ------------------------------------------------------------------
  setStage(def) {
    $("hud-stage").textContent = `stage_${String(def.stage).padStart(2, "0")}.${def.name.toLowerCase().replace(/\s+/g, "_")}`;
    $("hud-hint").textContent = "E/RMB dash · C crouch · SHIFT+C slide · R respawn · ESC pause";
  }

  /** Data-flood depth gauge (null = hide). */
  setFlood(gap) {
    const el = $("hud-flood");
    if (gap == null) {
      el.classList.remove("show");
      return;
    }
    el.classList.add("show");
    el.classList.toggle("danger", gap < 1.5);
    const txt = `heap overflow in ${Math.max(0, gap).toFixed(1)} m`;
    if (el.textContent !== "⚠ " + txt) el.textContent = "⚠ " + txt;
  }

  updateHud(data) {
    const { time, deaths, fps, dashPct = 1, dashing = false, sprinting = false, coins = 0, coinsTotal = 0, streak = 0 } = data;
    $("hud-time").textContent = formatTime(time);
    $("hud-time").classList.toggle("hidden", Save.settings.showTimer === false);
    $("hud-deaths").textContent = deaths;
    $("hud-coins").textContent = `${coins}/${coinsTotal}`;
    $("hud-streak").textContent = streak >= 2 ? `×${streak}` : "";

    const fpsEl = $("hud-fps");
    const showFps = Save.settings.showFps !== false;
    fpsEl.classList.toggle("hidden", !showFps);
    if (showFps) {
      const val = Math.max(1, Math.round(fps || 60));
      const txt = `${val} FPS`;
      if (fpsEl.textContent !== txt) fpsEl.textContent = txt;
      fpsEl.classList.toggle("mid", val >= 35 && val < 55);
      fpsEl.classList.toggle("low", val < 35);
    }

    const clamped = Math.max(0, Math.min(1, dashPct));
    const dashWrap = $("hud-dash");
    const ready = clamped >= 0.999 && !dashing;
    dashWrap.classList.toggle("ready", ready);
    $("dash-fill").style.width = `${Math.round(clamped * 100)}%`;
    $("dash-label").textContent = dashing ? "PHASING…" : ready ? "DASH READY [E/RMB]" : "RECHARGING…";

    const ch = $("crosshair");
    if (this._crossFlash <= 0) {
      ch.classList.toggle("sprint", sprinting);
    }
  }

  flashCrosshair(cls, seconds = 0.16) {
    const ch = $("crosshair");
    if (this._crossClass) ch.classList.remove(this._crossClass);
    this._crossClass = cls;
    this._crossFlash = seconds;
    ch.classList.add(cls);
  }

  toast(html, seconds = 2.4) {
    const el = $("toast");
    el.innerHTML = html;
    el.classList.add("show");
    this._toastTimer = seconds;
  }

  levelIntro(def) {
    $("intro-stage").textContent = `STAGE ${String(def.stage).padStart(2, "0")}`;
    $("intro-name").textContent = def.name;
    $("intro-sub").textContent = def.subtitle || "";
    $("intro").classList.add("show");
    this._introTimer = 2.6;
  }

  clearToast() {
    this._toastTimer = 0;
    $("toast").classList.remove("show");
  }

  /** Per-frame timers for transient UI. */
  update(dt) {
    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) $("toast").classList.remove("show");
    }
    if (this._introTimer > 0) {
      this._introTimer -= dt;
      if (this._introTimer <= 0) $("intro").classList.remove("show");
    }
    if (this._crossFlash > 0) {
      this._crossFlash -= dt;
      if (this._crossFlash <= 0 && this._crossClass) {
        $("crosshair").classList.remove(this._crossClass);
        this._crossClass = "";
      }
    }
  }

  showDeath(msg) {
    const el = $("death-msg");
    el.textContent = msg;
    el.dataset.text = msg;
    $("death").classList.add("active");
  }

  hideDeath() {
    $("death").classList.remove("active");
  }

  showComplete({ name, time, coinBonus = 0, coins = 0, coinsTotal = 0, allCoins = false, deaths, best, isBest, hasNext, medal, medals }) {
    const mr = $("complete-medal");
    mr.innerHTML = "";
    mr.appendChild(medalChip(medal, medal ? `${medal.toUpperCase()} MEDAL` : "NO MEDAL — beat the bronze time"));
    $("complete-targets").textContent = medalTargets(medals) + (coinBonus > 0 ? `  ·  byte bonus -${coinBonus.toFixed(2)}s` : "");
    $("complete-title").textContent = `${name} — cleared`;
    $("complete-time").textContent = formatTime(time);
    $("complete-coins").textContent = `${coins}/${coinsTotal}${allCoins ? " ★" : ""}`;
    $("complete-deaths").textContent = deaths;
    $("complete-best").textContent = formatTime(best);
    const quips = allCoins
      ? "// 100% bytes collected. maximum efficiency."
      : deaths === 0
        ? "// zero deaths. suspiciously clean code."
        : deaths < 5
          ? "// a few failed builds. totally normal."
          : "// it compiles. ship it.";
    $("complete-quip").textContent = (isBest ? "// new personal best! " : "") + quips;
    $("btn-next").disabled = !hasNext;
    $("btn-next").textContent = hasNext ? "Next stage" : "Next stage (coming soon)";
    this.show("complete");
  }

  /** Level 6 deploy window countdown (null = hide). */
  setDeployTimer(t) {
    const el = $("hud-deploy");
    if (t == null) {
      el.classList.remove("show");
      return;
    }
    el.classList.add("show");
    el.classList.toggle("danger", t < 10);
    const txt = `⏱ deploy window ${formatTime(Math.max(0, t)).slice(0, 5)}`;
    if (el.textContent !== txt) el.textContent = txt;
  }

  /** The end: shipped to production. */
  showWin({ total, deaths, medals }) {
    $("win-time").textContent = formatTime(total);
    $("win-deaths").textContent = deaths;
    const golds = medals.filter((m) => m.medal === "gold").length;
    const any = medals.filter((m) => m.medal).length;
    $("win-medals").textContent = `${any}/${medals.length}${golds ? ` (${golds} gold)` : ""}`;
    const list = $("win-medal-list");
    list.innerHTML = "";
    for (const m of medals) list.appendChild(medalChip(m.medal, `${m.name}`));
    this.show("win");
  }

  setPauseText(title, sub) {
    const panel = document.querySelector("#screen-pause .panel");
    panel.querySelector("h2").textContent = title;
    panel.querySelector("p").textContent = sub;
  }

  setDebug(text) {
    const el = $("debug");
    el.classList.toggle("active", !!text);
    if (text) el.textContent = text;
  }
}
