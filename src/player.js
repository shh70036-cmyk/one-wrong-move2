// =====================================================================
// player.js — kinematic first-person controller.
//
// The player is a vertical cylinder ("capsule") with feet at `pos`.
// Features: acceleration/friction, air control, coyote time, jump
// buffering, variable jump height, step-up, moving-platform carrying
// with velocity inheritance, knockback. Runs on a fixed timestep.
// There is NO visible body — the camera is the player's eyes.
// =====================================================================
import * as THREE from "three";
import { PLAYER, PHYSICS } from "./config.js";

const EPS = 0.001;

export class Player {
  constructor() {
    this.pos = new THREE.Vector3();
    this.prevPos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;

    this.onGround = false;
    this.ground = null;          // collider we're standing on
    this.coyote = 0;
    this.buffer = 0;
    this.jumping = false;
    this.jumpCut = false;
    this.airSpeedCap = PLAYER.walkSpeed;
    this.knockLock = 0;
    this.sprinting = false;

    // crouch-slide + phase dash (enabled on all stages for fluid movement)
    this.abilities = { slide: true, dash: true };
    this.height = PLAYER.height;
    this.crouching = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDir = new THREE.Vector3();
    this.strafeInput = 0;
    this.autoSprint = false;
    this.apexY = 0; // highest point since last grounded (fall-death check)

    this.stepOffset = 0;         // visual smoothing for step-ups (consumed by camera rig)
    this.events = [];            // {type:'jump'|'land'|'step', value}
    this.alive = true;
    this.frozen = false;

    // capsule sample spheres used by lethal hitbox tests
    this.capsule = {
      radius: PLAYER.radius,
      samples: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    };
    this._wish = new THREE.Vector3();
  }

  /** Place the player (checkpoint / spawn). */
  teleport(pos, yaw = 0) {
    if (Array.isArray(pos)) this.pos.fromArray(pos);
    else this.pos.copy(pos);
    this.prevPos.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.onGround = false;
    this.ground = null;
    this.coyote = 0;
    this.buffer = 0;
    this.jumping = false;
    this.knockLock = 0;
    this.stepOffset = 0;
    this.crouching = false;
    this.height = PLAYER.height;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.strafeInput = 0;
    this.apexY = this.pos.y;
    this.updateCapsule();
  }

  /** Mouse look. dx/dy in pixels. */
  look(dx, dy, sensitivity, invertY) {
    const k = 0.0022 * sensitivity;
    this.yaw -= dx * k;
    this.pitch -= dy * k * (invertY ? -1 : 1);
    const lim = Math.PI / 2 - 0.01;
    this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
  }

  /** Push the player (pistons etc.). Not lethal by itself. */
  knockback(vx, vy, vz) {
    this.vel.x += vx;
    this.vel.z += vz;
    this.vel.y = Math.max(this.vel.y, vy);
    if (vy > 0) {
      this.onGround = false;
      this.ground = null;
    }
    this.knockLock = PLAYER.knockbackControlLock;
    this.airSpeedCap = Math.max(this.airSpeedCap, Math.hypot(this.vel.x, this.vel.z));
  }

  updateCapsule() {
    const r = PLAYER.radius, h = this.height;
    const s = this.capsule.samples;
    s[0].set(this.pos.x, this.pos.y + r, this.pos.z);
    s[1].set(this.pos.x, this.pos.y + h * 0.5, this.pos.z);
    s[2].set(this.pos.x, this.pos.y + h - r, this.pos.z);
  }

  get horizontalSpeed() {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  /** One fixed physics step. */
  tick(dt, input, world) {
    this.prevPos.copy(this.pos);
    if (this.frozen) {
      input.consume("jump");
      return;
    }

    // ---------------- input → wish direction ----------------
    const ax = input.moveAxes();
    this.strafeInput = ax.x;
    const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
    // forward = (-sin, 0, -cos), right = (cos, 0, -sin)
    const wish = this._wish.set(-sinY * ax.y + cosY * ax.x, 0, -cosY * ax.y - sinY * ax.x);
    const hasInput = ax.x !== 0 || ax.y !== 0;
    const wantSprint = this.autoSprint ? (ax.y >= 0 && hasInput) : (input.held("sprint") && ax.y >= 0 && hasInput);
    this.sprinting = wantSprint;

    // ---------------- phase dash (E / Q / Right-Click) ----------------
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.abilities.dash && input.consume("dash") && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      if (hasInput) {
        this.dashDir.copy(wish).normalize();
      } else {
        this.dashDir.set(-sinY, 0, -cosY);
      }
      this.dashTimer = PLAYER.dashTime;
      this.dashCooldown = PLAYER.dashCooldown;
      this.slideTimer = 0;
      this.vel.x = this.dashDir.x * PLAYER.dashSpeed;
      this.vel.z = this.dashDir.z * PLAYER.dashSpeed;
      this.vel.y = Math.max(0, this.vel.y * 0.25);
      this.airSpeedCap = Math.max(this.airSpeedCap, PLAYER.sprintSpeed * 1.12);
      this.events.push({ type: "dash" });
    }

    // ---------------- jump timers ----------------
    this.buffer = Math.max(0, this.buffer - dt);
    if (input.consume("jump")) this.buffer = PLAYER.jumpBuffer;
    this.coyote = this.onGround ? PLAYER.coyoteTime : Math.max(0, this.coyote - dt);

    // ---------------- crouch / slide (level 3+) ----------------
    const canSlide = this.abilities.slide;
    const crouchPressed = input.consume("crouch") && canSlide;
    const wantCrouch = canSlide && input.held("crouch");
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (crouchPressed && this.onGround && this.slideCooldown <= 0 && this.horizontalSpeed > PLAYER.walkSpeed * 0.7) {
      // start a slide: burst of speed in the current direction
      const hs = this.horizontalSpeed;
      const sp = Math.max(hs + 2, PLAYER.slideSpeed);
      this.vel.x *= sp / hs;
      this.vel.z *= sp / hs;
      this.slideTimer = PLAYER.slideTime;
      this.slideCooldown = PLAYER.slideTime + 0.25;
      this.events.push({ type: "slide" });
    }
    if (this.slideTimer > 0 && !this.onGround) this.slideTimer = 0; // slid off a ledge: keep momentum
    if (wantCrouch || this.slideTimer > 0) this.crouching = true;
    else if (this.crouching && this._hasHeadroom(world)) this.crouching = false;
    this.height = this.crouching ? PLAYER.crouchHeight : PLAYER.height;

    // ---------------- horizontal acceleration ----------------
    let speed = this.sprinting && !this.crouching ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (this.crouching && this.onGround) speed = PLAYER.crouchSpeed;
    let accel;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vel.x = this.dashDir.x * PLAYER.dashSpeed;
      this.vel.z = this.dashDir.z * PLAYER.dashSpeed;
      accel = 0;
      if (this.dashTimer <= 0) {
        // smooth carry-out speed so landing/jumping after dash feels buttery
        const carry = PLAYER.sprintSpeed * 1.06;
        this.vel.x = this.dashDir.x * carry;
        this.vel.z = this.dashDir.z * carry;
      }
    } else if (this.slideTimer > 0) {
      // sliding: friction along the velocity + light steering, no normal accel
      this.slideTimer -= dt;
      const hs = this.horizontalSpeed;
      const ns = Math.max(0, hs - PLAYER.slideFriction * dt);
      if (hasInput) {
        this.vel.x += wish.x * 10 * dt;
        this.vel.z += wish.z * 10 * dt;
      }
      const hs2 = this.horizontalSpeed || 1;
      this.vel.x *= ns / hs2;
      this.vel.z *= ns / hs2;
      accel = 0;
    } else if (this.onGround) {
      accel = hasInput ? PLAYER.groundAccel : PLAYER.groundDecel;
      this.airSpeedCap = speed;
    } else {
      // keep take-off momentum in the air (releasing Shift mid-air doesn't brake you)
      speed = Math.max(speed, this.airSpeedCap);
      accel = hasInput ? PLAYER.airAccel : PLAYER.airDecel;
    }
    if (this.knockLock > 0) {
      this.knockLock -= dt;
      accel *= 0.12;
    }
    const tx = wish.x * speed, tz = wish.z * speed;
    let dvx = tx - this.vel.x, dvz = tz - this.vel.z;
    const dlen = Math.hypot(dvx, dvz);
    const maxDv = accel * dt;
    if (dlen > maxDv) {
      dvx *= maxDv / dlen;
      dvz *= maxDv / dlen;
    }
    this.vel.x += dvx;
    this.vel.z += dvz;

    // ---------------- jump ----------------
    let jumpedThisTick = false;
    if (this.buffer > 0 && this.coyote > 0) {
      if (this.ground) {
        // inherit the platform's (or conveyor belt's) momentum
        const sv = this.ground.surfaceVelocity;
        this.vel.x += this.ground.velocity.x + (sv ? sv.x : 0);
        this.vel.z += this.ground.velocity.z + (sv ? sv.z : 0);
      }
      this.vel.y = PLAYER.jumpVelocity + (this.ground ? Math.max(0, this.ground.velocity.y) : 0);
      this.onGround = false;
      this.ground = null;
      this.coyote = 0;
      this.buffer = 0;
      this.jumping = true;
      this.jumpCut = false;
      // slide-jump keeps the slide speed → long jump
      this.airSpeedCap = Math.max(PLAYER.walkSpeed, this.horizontalSpeed);
      this.slideTimer = 0;
      jumpedThisTick = true;
      this.events.push({ type: "jump" });
    }

    // variable jump height: releasing Space early cuts the ascent
    if (this.jumping && !this.jumpCut && this.vel.y > 0 && !input.held("jump")) {
      this.vel.y *= PLAYER.jumpCutMul;
      this.jumpCut = true;
    }

    // ---------------- gravity ----------------
    if (this.dashTimer <= 0) {
      const g = PHYSICS.gravity * (this.vel.y < 0 ? PHYSICS.fallGravityMul : 1);
      this.vel.y = Math.max(-PHYSICS.terminalVelocity, this.vel.y - g * dt);
    } else {
      this.vel.y = 0;
    }

    // ---------------- moving platform carry ----------------
    const lastGround = this.ground;
    if (this.onGround && this.ground) {
      this.pos.add(this.ground.delta);
      // conveyor belt surface drags the player along
      if (this.ground.surfaceVelocity) this.pos.addScaledVector(this.ground.surfaceVelocity, dt);
    }

    // ---------------- integrate + collide ----------------
    const prevFeetY = this.pos.y;
    const prevHeadY = this.pos.y + this.height;
    const fallSpeed = -this.vel.y;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;

    const wasGround = this.onGround;
    // step-up is also allowed during coyote time, so walking off a ledge onto a
    // same-height platform across a small gap catches the edge instead of clipping it
    const canStep = wasGround || (this.coyote > 0 && !this.jumping);
    const landedOn = this._collide(world, prevFeetY, prevHeadY, canStep);

    if (landedOn) {
      this.onGround = true;
      this.ground = landedOn;
      if (this.vel.y < 0) this.vel.y = 0;
      this.jumping = false;
    } else {
      this.onGround = false;
      this.ground = null;
    }

    if (!wasGround && this.onGround) {
      this.events.push({ type: "land", value: fallSpeed });
    }
    // walked off a moving platform → keep its momentum
    if (wasGround && !this.onGround && !jumpedThisTick && lastGround) {
      const sv = lastGround.surfaceVelocity;
      this.vel.x += lastGround.velocity.x + (sv ? sv.x : 0);
      this.vel.z += lastGround.velocity.z + (sv ? sv.z : 0);
      if (lastGround.velocity.y > 0) this.vel.y += lastGround.velocity.y;
      this.airSpeedCap = Math.max(PLAYER.walkSpeed, this.horizontalSpeed);
    }

    // fall tracking (for levels with fall-death)
    if (this.onGround) this.apexY = this.pos.y;
    else this.apexY = Math.max(this.apexY, this.pos.y);

    this.updateCapsule();
  }

  /**
   * Resolve penetration against all solid colliders.
   * Returns the collider we are standing on (or null).
   */
  /** Can the player stand up (no solid in the standing-height band above)? */
  _hasHeadroom(world) {
    const r = PLAYER.radius - 0.03;
    const y0 = this.pos.y + PLAYER.crouchHeight - 0.01, y1 = this.pos.y + PLAYER.height;
    for (const c of world.colliders) {
      if (!c.enabled || c.bottom >= y1 || c.top <= y0) continue;
      if (c.horizontalPen(this.pos.x, this.pos.z, r)) return false;
    }
    return true;
  }

  _collide(world, prevFeetY, prevHeadY, wasGround) {
    const r = PLAYER.radius, H = this.height;
    let groundC = null;

    for (let iter = 0; iter < 4; iter++) {
      let resolved = false;
      for (const c of world.colliders) {
        if (!c.enabled) continue;
        const y0 = this.pos.y, y1 = y0 + H;
        const top = c.top, bot = c.bottom;
        if (y1 <= bot + EPS || y0 >= top - EPS) continue;
        const hp = c.horizontalPen(this.pos.x, this.pos.z, r - 0.02);
        if (!hp) continue;

        const upPen = top - y0;
        const wasAbove = prevFeetY >= c.prevTop - 0.04;
        const wasBelow = prevHeadY <= c.prevBottom + 0.04;

        if (wasAbove) {
          // landing on top
          this.pos.y = top;
          groundC = c;
        } else if (wasBelow && this.vel.y > 0) {
          // bonk head on ceiling
          this.pos.y = bot - H;
          this.vel.y = Math.min(0, this.vel.y);
          this.jumpCut = true;
        } else if (wasGround && upPen <= PLAYER.stepHeight && this.vel.y <= 0.01) {
          // auto step-up on small ledges
          this.pos.y = top;
          this.stepOffset -= upPen;
          groundC = c;
        } else {
          // wall: push out horizontally and remove velocity into the wall
          this.pos.x += hp.nx * (hp.pen + 0.001);
          this.pos.z += hp.nz * (hp.pen + 0.001);
          const vn = this.vel.x * hp.nx + this.vel.z * hp.nz;
          if (vn < 0) {
            this.vel.x -= vn * hp.nx;
            this.vel.z -= vn * hp.nz;
          }
        }
        resolved = true;
      }
      if (!resolved) break;
    }

    // Ground probe: keep contact on gentle drops / descending platforms.
    if (!groundC && wasGround && this.vel.y <= 0) {
      let best = null, bestTop = -Infinity;
      for (const c of world.colliders) {
        if (!c.enabled) continue;
        const top = c.top;
        if (top > this.pos.y + EPS || top < this.pos.y - 0.12) continue;
        if (!c.horizontalPen(this.pos.x, this.pos.z, r - 0.02)) continue;
        if (top > bestTop) {
          bestTop = top;
          best = c;
        }
      }
      if (best) {
        this.pos.y = bestTop;
        groundC = best;
      }
    }
    return groundC;
  }
}
