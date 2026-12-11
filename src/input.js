// =====================================================================
// input.js — keyboard + mouse (Pointer Lock) input.
// Edge-triggered presses are latched until the physics tick consumes
// them, so a quick tap is never lost between fixed steps.
// =====================================================================

const BINDINGS = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  jump: ["Space"],
  sprint: ["ShiftLeft", "ShiftRight"],
  dash: ["KeyE", "KeyQ"],
  // C only: Ctrl+W (crouch while walking) would close the browser tab and can't be blocked
  crouch: ["KeyC"],
  restart: ["KeyR"],
};

// Keys whose browser default (scrolling, help page…) we block.
const BLOCK_DEFAULT = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "F1", "Tab"]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();     // codes currently held
    this.latched = new Set();  // action names pressed since last consume
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.locked = false;
    // fallback: some browsers / embedded views refuse pointer lock. Then we
    // play WITHOUT capture and read mouse movement over the window instead.
    this.fallback = false;
    this.enabled = false;      // gameplay input enabled
    this.listeners = {};       // event name -> [fn]

    window.addEventListener("keydown", (e) => this._onKeyDown(e));
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("mousedown", (e) => {
      if (e.button === 2 && this.enabled) {
        this.latched.add("dash");
      }
    });
    document.addEventListener("mousemove", (e) => {
      if (!this.enabled || (!this.locked && !this.fallback)) return;
      // Ignore absurd spikes some browsers emit on lock/unlock.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    document.addEventListener("pointerlockchange", () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.mouseDX = this.mouseDY = 0;
      clearTimeout(this._lockTimer);
      this._emit("lockchange", this.locked);
    });
    document.addEventListener("pointerlockerror", () => {
      clearTimeout(this._lockTimer);
      this._emit("lockerror");
    });
  }

  on(name, fn) {
    (this.listeners[name] ||= []).push(fn);
  }

  _emit(name, arg) {
    (this.listeners[name] || []).forEach((fn) => fn(arg));
  }

  _onKeyDown(e) {
    if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      for (const [action, codes] of Object.entries(BINDINGS)) {
        if (codes.includes(e.code)) this.latched.add(action);
      }
      this._emit("keydown", e);
    }
    this.down.add(e.code);
  }

  /** Is an action currently held? */
  held(action) {
    if (!this.enabled) return false;
    return BINDINGS[action].some((c) => this.down.has(c));
  }

  /** Was an action pressed since last consumed? (consumes it) */
  consume(action) {
    if (!this.latched.has(action)) return false;
    this.latched.delete(action);
    return this.enabled;
  }

  clearLatched() {
    this.latched.clear();
  }

  /** Movement axes in local space: x = strafe, y = forward. */
  moveAxes() {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = 0, y = 0;
    if (this.held("forward")) y += 1;
    if (this.held("back")) y -= 1;
    if (this.held("right")) x += 1;
    if (this.held("left")) x -= 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  takeMouse() {
    const d = { x: this.mouseDX, y: this.mouseDY };
    this.mouseDX = this.mouseDY = 0;
    return d;
  }

  requestLock() {
    // some embedded browsers silently ignore the request: treat silence as an error
    clearTimeout(this._lockTimer);
    this._lockTimer = setTimeout(() => {
      if (!this.locked) this._emit("lockerror");
    }, 900);
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: true });
      // Some browsers return a promise, reject unadjustedMovement, or return undefined.
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          try {
            const p2 = this.canvas.requestPointerLock();
            if (p2 && typeof p2.catch === "function") p2.catch(() => this._emit("lockerror"));
          } catch {
            this._emit("lockerror");
          }
        });
      }
    } catch {
      this._emit("lockerror");
    }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
