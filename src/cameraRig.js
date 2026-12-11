// =====================================================================
// cameraRig.js — first-person camera "juice".
// The camera IS the player's eyes: it sits at eye height inside the
// (invisible) player capsule. Adds head-bob, landing dip, FOV kick
// when sprinting, step-up smoothing and trauma-based camera shake.
// =====================================================================
import * as THREE from "three";
import { PLAYER, CAMERA } from "./config.js";

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.camera.rotation.order = "YXZ";
    this.bobPhase = 0;
    this.bobAmt = 0;
    this.dip = 0;
    this.dipVel = 0;
    this.trauma = 0;
    this.time = 0;
    this.fov = CAMERA.baseFov;
    this.eye = PLAYER.eyeHeight;
    this.slideRoll = 0;
    this.strafeRoll = 0;
    this._lastStepIndex = 0;
    this._pos = new THREE.Vector3();
    this.forward = new THREE.Vector3();
  }

  /** Add camera shake (0..1). */
  addTrauma(a) {
    this.trauma = Math.min(1, this.trauma + a);
  }

  onLand(fallSpeed) {
    const k = Math.min(1, Math.max(0, (fallSpeed - 2) / 16));
    this.dipVel -= k * CAMERA.landDipMax * 14;
    if (k > 0.6) this.addTrauma(0.25 * k);
  }

  reset() {
    this.dip = this.dipVel = this.trauma = this.bobAmt = 0;
  }

  /**
   * @returns {boolean} true when a footstep should play this frame
   */
  update(dt, player, alpha, settings) {
    this.time += dt;
    let footstep = false;

    // interpolate physics state for smooth rendering at any refresh rate
    const p = this._pos.lerpVectors(player.prevPos, player.pos, alpha);

    // step-up smoothing (player snaps up, eyes glide)
    player.stepOffset *= Math.exp(-dt * 16);
    if (Math.abs(player.stepOffset) < 0.001) player.stepOffset = 0;

    // head bob (none while sliding)
    const speed = player.onGround && player.slideTimer <= 0 ? player.horizontalSpeed : 0;
    const targetAmt = Math.min(1.4, speed / PLAYER.walkSpeed);
    this.bobAmt += (targetAmt - this.bobAmt) * Math.min(1, dt * 10);
    if (speed > 0.5) {
      this.bobPhase += dt * speed * CAMERA.bobSpeed;
      const stepIndex = Math.floor(this.bobPhase / Math.PI);
      if (stepIndex !== this._lastStepIndex) {
        this._lastStepIndex = stepIndex;
        footstep = true;
      }
    }
    const bobY = -Math.abs(Math.sin(this.bobPhase)) * CAMERA.bobAmount * this.bobAmt + CAMERA.bobAmount * 0.5 * this.bobAmt;
    const bobX = Math.sin(this.bobPhase) * CAMERA.bobAmount * 0.5 * this.bobAmt;

    // landing dip — damped spring
    const k = 160, c = 18;
    this.dipVel += (-k * this.dip - c * this.dipVel) * dt;
    this.dip += this.dipVel * dt;
    this.dip = Math.max(-CAMERA.landDipMax, Math.min(0.1, this.dip));

    // shake (trauma^2, smooth pseudo-noise)
    this.trauma = Math.max(0, this.trauma - CAMERA.shakeDecay * dt);
    const s = this.trauma * this.trauma;
    const t = this.time * 32;
    const shX = s * 0.03 * (Math.sin(t * 1.1) + Math.sin(t * 2.3 + 1.7) * 0.5);
    const shY = s * 0.03 * (Math.sin(t * 1.3 + 4.1) + Math.sin(t * 2.9) * 0.5);
    const shR = s * 0.04 * Math.sin(t * 0.9 + 2.3);

    // eye height glides down/up when crouching
    const eyeTarget = player.crouching ? PLAYER.crouchEye : PLAYER.eyeHeight;
    this.eye += (eyeTarget - this.eye) * Math.min(1, dt * 14);
    if (dt === 0) this.eye = eyeTarget;
    const sliding = player.slideTimer > 0;
    const dashing = player.dashTimer > 0;
    this.slideRoll += ((sliding ? 0.05 : 0) - this.slideRoll) * Math.min(1, dt * 8);
    const targetStrafeRoll = -(player.strafeInput || 0) * (CAMERA.strafeRoll || 0.022);
    this.strafeRoll += (targetStrafeRoll - this.strafeRoll) * Math.min(1, dt * 10);

    // position: eyes
    const cam = this.camera;
    const rightX = Math.cos(player.yaw), rightZ = -Math.sin(player.yaw);
    cam.position.set(
      p.x + rightX * bobX,
      p.y + this.eye + player.stepOffset + bobY + this.dip,
      p.z + rightZ * bobX,
    );
    cam.rotation.set(player.pitch + shX, player.yaw + shY, shR + bobX * 0.15 + this.slideRoll + this.strafeRoll);

    // FOV kick while sprinting / sliding / dashing
    const sprintK = (player.sprinting && player.horizontalSpeed > PLAYER.walkSpeed + 0.3) || sliding ? 1 : 0;
    const targetFov = settings.fov + CAMERA.sprintFovKick * sprintK * (sliding ? 1.35 : 1) + (dashing ? (CAMERA.dashFovKick || 11) : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * (dashing ? 18 : 8));
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }

    cam.getWorldDirection(this.forward);
    return footstep;
  }
}
