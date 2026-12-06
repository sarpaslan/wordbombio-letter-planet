import * as THREE from "./vendor/three.module.min.js";
import { WHITE } from "./palette.js";
import { PALETTE_GLSL } from "./shade.js";

const MAX = 1200;
const PULL = 2.4;
const DRAG = 0.9;
const GLINT = 0.3;
const SHRINK_AT = 0.45;

const VERTEX = `
attribute float aColor;
attribute float aSize;
varying float vColor;

void main() {
  vColor = aColor;
  gl_PointSize = max(aSize, 1.0);
  gl_Position = aSize < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = `
varying float vColor;

void main() {
  gl_FragColor = tone(int(vColor + 0.5));
}
`;

export class Sparks {
  constructor(parent, palette) {
    this.position = new Float32Array(MAX * 3);
    this.velocity = new Float32Array(MAX * 3);
    this.color = new Float32Array(MAX);
    this.size = new Float32Array(MAX);
    this.life = new Float32Array(MAX);
    this.ttl = new Float32Array(MAX).fill(1);
    this.next = 0;
    this.awake = false;
    this.attributes = {
      position: new THREE.BufferAttribute(this.position, 3),
      aColor: new THREE.BufferAttribute(this.color, 1),
      aSize: new THREE.BufferAttribute(this.size, 1),
    };
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(this.attributes)) g.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
    const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { palette: { value: palette } }, vertexShader: VERTEX, fragmentShader: PALETTE_GLSL + FRAGMENT }));
    points.frustumCulled = false;
    points.renderOrder = 3;
    parent.add(points);
  }

  burst(center, color, count, power = 1) {
    const spread = new THREE.Vector3();
    for (let n = 0; n < count; n++) {
      const i = this.next;
      const k = i * 3;
      this.next = (i + 1) % MAX;
      spread.randomDirection();
      const speed = (0.35 + Math.random() * 0.55) * power;
      for (let a = 0; a < 3; a++) {
        const c = center.getComponent(a);
        this.position[k + a] = c * 1.06 + spread.getComponent(a) * 0.02;
        this.velocity[k + a] = c * speed + spread.getComponent(a) * 0.35 * power;
      }
      this.color[i] = Math.random() < GLINT ? WHITE : color;
      this.life[i] = this.ttl[i] = 0.6 + Math.random() * 0.6;
    }
    this.awake = true;
  }

  frame(dt) {
    if (!this.awake) return;
    const p = this.position;
    const v = this.velocity;
    const drag = Math.exp(-dt * DRAG);
    let alive = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) {
        this.size[i] = 0;
        continue;
      }
      const k = i * 3;
      for (let a = 0; a < 3; a++) {
        v[k + a] = (v[k + a] - p[k + a] * PULL * dt) * drag;
        p[k + a] += v[k + a] * dt;
      }
      this.life[i] = Math.hypot(p[k], p[k + 1], p[k + 2]) < 1 ? 0 : this.life[i] - dt;
      this.size[i] = this.life[i] <= 0 ? 0 : this.life[i] / this.ttl[i] > SHRINK_AT ? 2 : 1;
      if (this.life[i] > 0) alive++;
    }
    for (const attribute of Object.values(this.attributes)) attribute.needsUpdate = true;
    this.awake = alive > 0;
  }
}
