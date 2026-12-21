import * as THREE from "./vendor/three.module.min.js";

const RADIUS = 1.2;
const MARGIN = 1.16;
const MARGIN_TALL = 1.06;
const TALL = 0.75;
const SPIN = 0.07;
const SPIN_AFTER = 1.6;
const DRAG = 0.0055;
const FLING_MAX = 4;
const FLING_WINDOW_MS = 80;
const PITCH = 1.1;
const TURN_RATE = 4;
const TAP_PX = 6;
const TAU = Math.PI * 2;

const wrap = (angle) => ((((angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export class Orbit {
  constructor(globe, camera, surface, onTap) {
    this.globe = globe;
    this.camera = camera;
    this.yaw = 0.5;
    this.pitch = 0.32;
    this.fling = { yaw: 0, pitch: 0 };
    this.aim = null;
    this.drag = null;
    this.fitted = 5;
    this.rise = 0.12;
    this.kick = 0;
    this.idle = 0;
    this.spin = true;
    this.zoom = 1;
    surface.addEventListener("pointerdown", (e) => this.down(e));
    surface.addEventListener("pointermove", (e) => this.move(e));
    surface.addEventListener("pointerup", (e) => this.up(e, onTap));
    surface.addEventListener("pointercancel", () => {
      this.drag = null;
    });
  }

  down(e) {
    e.target.setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, at: performance.now(), moved: false };
    this.fling = { yaw: 0, pitch: 0 };
  }

  move(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const now = performance.now();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const dt = Math.max(1, now - d.at) / 1000;
    d.x = e.clientX;
    d.y = e.clientY;
    d.at = now;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < TAP_PX) return;
    d.moved = true;
    this.aim = null;
    this.idle = 0;
    this.yaw += dx * DRAG;
    this.pitch = clamp(this.pitch + dy * DRAG, PITCH);
    this.fling = { yaw: clamp((dx * DRAG) / dt, FLING_MAX), pitch: clamp((dy * DRAG) / dt, FLING_MAX) };
  }

  up(e, onTap) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (performance.now() - d.at > FLING_WINDOW_MS) this.fling = { yaw: 0, pitch: 0 };
    if (!d.moved) onTap(e);
  }

  fit(width, height) {
    const aspect = width / Math.max(1, height);
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const side = Math.atan(Math.tan(half) * aspect);
    const tall = aspect < TALL;
    this.fitted = (RADIUS * (tall ? MARGIN_TALL : MARGIN)) / Math.sin(Math.min(half, side)) / this.zoom;
    this.rise = tall ? 0.22 : 0.12;
  }

  look(direction, rate) {
    const pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
    this.aim = { yaw: -Math.atan2(direction.x, direction.z), pitch: clamp(pitch, PITCH), rate };
    this.idle = 0;
  }

  turn() {
    this.aim = { yaw: this.yaw + Math.PI, pitch: this.pitch, rate: TURN_RATE };
    this.idle = 0;
  }

  punch(amount) {
    this.kick = amount;
  }

  frame(dt, hold) {
    this.idle = hold ? 0 : this.idle + dt;
    if (!this.drag && this.aim) {
      const k = 1 - Math.exp(-dt * this.aim.rate);
      const yaw = wrap(this.aim.yaw - this.yaw);
      const pitch = this.aim.pitch - this.pitch;
      this.yaw += yaw * k;
      this.pitch += pitch * k;
      if (Math.abs(yaw) + Math.abs(pitch) < 0.003) this.aim = null;
    } else if (!this.drag) {
      const decay = Math.exp(-dt * 2.5);
      this.yaw += this.fling.yaw * dt + (this.spin ? SPIN : 0) * dt * Math.min(1, Math.max(0, (this.idle - SPIN_AFTER) / 2));
      this.pitch = clamp(this.pitch + this.fling.pitch * dt, PITCH);
      this.fling.yaw *= decay;
      this.fling.pitch *= decay;
    }
    this.kick *= Math.exp(-dt * 2.2);
    this.globe.rotation.set(this.pitch, this.yaw, 0, "XYZ");
    this.camera.position.set(0, -this.rise, this.fitted * (1 - this.kick));
  }
}
