import * as THREE from "./vendor/three.module.min.js";
import { WHITE } from "./palette.js";
import { PALETTE_GLSL } from "./shade.js";
import { centerOf } from "./space.js";

const FLASH_S = 1.1;
const FLASH_STEPS = 4;
const FROM = 0.32;
const TO = 0.68;
const BRUSH = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];

const VERTEX = `
uniform sampler2D tiles;
uniform vec2 resolution;
uniform vec2 nudge;
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec3 aPair;
varying float vFacing;

vec3 topOf(vec3 center, float tile) {
  int id = int(tile + 0.5);
  float lift = texelFetch(tiles, ivec2(id, 0), 0).b;
  float risen = floor(texelFetch(tiles, ivec2(id, 1), 0).b * 4.0 + 0.001) / 4.0;
  return center * (1.0 + lift) * mix(0.78, 1.0, risen);
}

void main() {
  vec3 at = mix(topOf(aFrom, aPair.x), topOf(aTo, aPair.y), aPair.z);
  vec4 view = modelViewMatrix * vec4(at, 1.0);
  vFacing = dot(normalize(normalMatrix * at), normalize(-view.xyz));
  gl_Position = projectionMatrix * view;
  gl_Position.xy += nudge * 2.0 / resolution * gl_Position.w;
}
`;

const FRAGMENT = `
uniform int color;
uniform float density;
varying float vFacing;

void main() {
  if (vFacing < 0.3 || bayer() >= density) discard;
  gl_FragColor = tone(color);
}
`;

function stitches(path) {
  const from = [];
  const to = [];
  const pair = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = centerOf(path[i]);
    const b = centerOf(path[i + 1]);
    for (const along of [FROM, TO]) {
      from.push(a.x, a.y, a.z);
      to.push(b.x, b.y, b.z);
      pair.push(path[i], path[i + 1], along);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(from, 3));
  g.setAttribute("aFrom", new THREE.Float32BufferAttribute(from, 3));
  g.setAttribute("aTo", new THREE.Float32BufferAttribute(to, 3));
  g.setAttribute("aPair", new THREE.Float32BufferAttribute(pair, 3));
  return g;
}

export class Links {
  constructor(parent, shared) {
    this.parent = parent;
    this.shared = shared;
    this.lines = new Map();
    this.flashes = 0;
  }

  set(key, path, color, fade = 0) {
    const signature = `${color}:${path.join(",")}`;
    if (this.lines.get(key)?.signature === signature) return;
    this.remove(key);
    if (path.length < 2) return;
    const geometry = stitches(path);
    const uniforms = {
      tiles: this.shared.tiles,
      palette: this.shared.palette,
      resolution: this.shared.resolution,
      color: { value: color },
      density: { value: 1 },
    };
    const group = new THREE.Group();
    for (const [x, y] of BRUSH) {
      const material = new THREE.ShaderMaterial({
        uniforms: { ...uniforms, nudge: { value: new THREE.Vector2(x, y) } },
        vertexShader: VERTEX,
        fragmentShader: PALETTE_GLSL + FRAGMENT,
        depthTest: false,
        depthWrite: false,
      });
      const strand = new THREE.LineSegments(geometry, material);
      strand.frustumCulled = false;
      strand.renderOrder = 1;
      group.add(strand);
    }
    this.parent.add(group);
    this.lines.set(key, { group, geometry, density: uniforms.density, signature, fade, age: 0 });
  }

  flash(path) {
    this.set(`flash:${this.flashes++}`, path, WHITE, FLASH_S);
  }

  keep(prefix, keys) {
    for (const key of [...this.lines.keys()]) if (key.startsWith(prefix) && !keys.has(key)) this.remove(key);
  }

  remove(key) {
    const line = this.lines.get(key);
    if (!line) return;
    this.parent.remove(line.group);
    line.geometry.dispose();
    for (const strand of line.group.children) strand.material.dispose();
    this.lines.delete(key);
  }

  frame(dt) {
    for (const [key, line] of this.lines) {
      if (!line.fade) continue;
      line.age += dt;
      if (line.age >= line.fade) this.remove(key);
      else line.density.value = Math.ceil((1 - line.age / line.fade) * FLASH_STEPS) / FLASH_STEPS;
    }
  }
}
