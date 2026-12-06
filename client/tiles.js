import * as THREE from "./vendor/three.module.min.js";
import { glyphAtlas } from "./glyphs.js";
import { TILES } from "./model.js";
import { BONE, hueOf, styleOf } from "./palette.js";
import { PALETTE_GLSL, TILE_GLSL } from "./shade.js";
import { centerOf, frameAt } from "./space.js";

const ROWS = 2;
const FACE_INSET = 1;
const BASE_R = 0.93;
const CORE_R = 0.955;
const FLIP_S = 0.5;
const RIPPLE_S = 0.07;
const RISE_S = 0.5;
const RISE_SWEEP = 0.55;
const LIFT_BASE = 0.012;
const LIFT_STEP = 0.008;
const LIFT_MAX = 12;
const LIFT_HINT = 0.03;
const BEAT_HZ = 2.5;
const PATH = 1;
const HEAD = 2;
const HINT = 4;

export const FACE_SPAN = 0.221;

const SLAB_VERTEX = `
attribute float aTop;
attribute float aSide;
attribute float aRim;
uniform float tilePx;
varying float vFill;
varying float vPattern;
varying float vFrame;
varying float vFrameEnd;
varying float vBand;
varying float vRim;
varying float vSide;
varying float vInked;

void main() {
  readTile();
  look(vFill, vPattern, vFrame);
  if (aSide > 0.5) vFill = hueOf(baseStyle());
  vFrameEnd = rowB.r > 0.5 ? 2.0 : 3.0;
  vRim = aRim;
  vSide = aSide;
  vec4 view = modelViewMatrix * vec4(bend(position, aTop), 1.0);
  vec3 up = normalize(normalMatrix * aCenter);
  vBand = bandOf(up);
  vInked = tilePx * dot(up, normalize(-view.xyz)) >= 6.5 ? 1.0 : 0.0;
  gl_Position = projectionMatrix * view;
}
`;

const SLAB_FRAGMENT = `
varying float vFill;
varying float vPattern;
varying float vFrame;
varying float vFrameEnd;
varying float vBand;
varying float vRim;
varying float vSide;
varying float vInked;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int fill = int(vFill + 0.5);
  bool soft = shadeOf(fill) != INK;
  float level = ramp(fill, vBand);
  if (vSide > 0.5) {
    gl_FragColor = tone(shaded(fill, vInked < 0.5 ? level : soft ? 4.0 : 2.0));
    return;
  }
  float inset = (1.0 - vRim) / max(fwidth(vRim), 0.0001);
  if (vPattern > 0.5 && (vPattern < 1.5 ? p.y : p.x) % 3 == 0) fill = WHITE;
  if (vBand < 0.0 && soft && bayer() < 0.5) fill = WHITE;
  if (vFrame > -0.5 && inset < vFrameEnd) {
    fill = int(vFrame + 0.5);
    level = 0.0;
  }
  if (vInked > 0.5 && inset < 1.0) {
    fill = INK;
    level = 0.0;
  }
  gl_FragColor = tone(shaded(fill, level));
}
`;

const LETTER_VERTEX = `
attribute vec2 aCorner;
attribute vec4 aBig;
attribute vec4 aSmall;
uniform vec2 resolution;
uniform float tilePx;
varying vec2 vTexel;
varying float vFill;
varying float vBand;

void main() {
  readTile();
  float pattern;
  float frame;
  look(vFill, pattern, frame);
  vec4 view = modelViewMatrix * vec4(bend(aCenter, 1.0), 1.0);
  vec3 up = normalize(normalMatrix * aCenter);
  vBand = bandOf(up);
  float span = tilePx * dot(up, normalize(-view.xyz));
  vec4 cell = span >= 9.5 ? aBig : span >= 7.5 ? aSmall : vec4(0.0);
  bool flipping = turn > 0.17 && turn < 0.83;
  if (cell.z < 0.5 || flipping || rowB.b < 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec4 clip = projectionMatrix * view;
  vec2 center = (clip.xy / clip.w * 0.5 + 0.5) * resolution;
  vec2 at = floor(center - cell.zw * 0.5 + 0.5) + aCorner * cell.zw;
  vTexel = cell.xy + aCorner * cell.zw;
  gl_Position = vec4((at / resolution * 2.0 - 1.0) * clip.w, clip.z, clip.w);
}
`;

const LETTER_FRAGMENT = `
uniform sampler2D glyphs;
varying vec2 vTexel;
varying float vFill;
varying float vBand;

void main() {
  vec4 mark = texelFetch(glyphs, ivec2(vTexel), 0);
  int fill = int(vFill + 0.5);
  int plate = lighter(fill, ramp(fill, vBand));
  if (mark.r > 0.5) gl_FragColor = tone(paleText(plate) ? WHITE : INK);
  else if (mark.g > 0.5) gl_FragColor = tone(plate);
  else discard;
}
`;

const CORE_VERTEX = `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CORE_FRAGMENT = `
void main() {
  gl_FragColor = tone(INK);
}
`;

function liftOf(owner, len) {
  return owner >= 0 && len > 0 ? LIFT_BASE + LIFT_STEP * Math.min(len, LIFT_MAX) : 0;
}

function ringOf(tile, c) {
  const { east, north } = frameAt(c);
  const angle = (v) => {
    const d = v.clone().sub(c);
    return Math.atan2(d.dot(north), d.dot(east));
  };
  const around = TILES.neighbors[tile].map(centerOf).sort((a, b) => angle(a) - angle(b));
  return around.map((v, i) => c.clone().add(v).add(around[(i + 1) % around.length]).normalize());
}

function geometry(attributes) {
  const g = new THREE.BufferGeometry();
  for (const [name, [values, size]] of Object.entries(attributes)) g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  return g;
}

function slabGeometry() {
  const position = [];
  const normal = [];
  const center = [];
  const ids = [];
  const top = [];
  const side = [];
  const rim = [];
  for (let tile = 0; tile < TILES.size; tile++) {
    const c = centerOf(tile);
    const ring = ringOf(tile, c);
    const face = ring.map((k) => c.clone().lerp(k, FACE_INSET).normalize());
    const base = face.map((k) => k.clone().multiplyScalar(BASE_R));
    const put = (p, n, up, wall, edge) => {
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      center.push(c.x, c.y, c.z);
      ids.push(tile);
      top.push(up);
      side.push(wall);
      rim.push(edge);
    };
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const mid = ring[i].clone().add(ring[j]);
      const out = mid.sub(c.clone().multiplyScalar(mid.dot(c))).normalize();
      put(c, c, 1, 0, 0);
      put(face[i], c, 1, 0, 1);
      put(face[j], c, 1, 0, 1);
      put(face[i], out, 1, 1, 1);
      put(base[i], out, 0, 1, 1);
      put(base[j], out, 0, 1, 1);
      put(face[i], out, 1, 1, 1);
      put(base[j], out, 0, 1, 1);
      put(face[j], out, 1, 1, 1);
    }
  }
  return geometry({ position: [position, 3], normal: [normal, 3], aCenter: [center, 3], aTile: [ids, 1], aTop: [top, 1], aSide: [side, 1], aRim: [rim, 1] });
}

function letterGeometry(letters, atlas) {
  const center = [];
  const ids = [];
  const corner = [];
  const big = [];
  const small = [];
  for (let tile = 0; tile < TILES.size; tile++) {
    const c = centerOf(tile);
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      center.push(c.x, c.y, c.z);
      ids.push(tile);
      corner.push(x, y);
      big.push(...atlas.big.get(letters[tile]));
      small.push(...atlas.small.get(letters[tile]));
    }
  }
  return geometry({ position: [center, 3], aCenter: [center, 3], aTile: [ids, 1], aCorner: [corner, 2], aBig: [big, 4], aSmall: [small, 4] });
}

export class Tiles {
  constructor(parent, palette) {
    this.time = 0;
    this.delays = new Map();
    this.mineHue = BONE;
    this.data = new Float32Array(TILES.size * ROWS * 4);
    this.texture = new THREE.DataTexture(this.data, TILES.size, ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.uniforms = {
      tiles: { value: this.texture },
      palette: { value: palette },
      glyphs: { value: null },
      beat: { value: 0 },
      resolution: { value: new THREE.Vector2(1, 1) },
      tilePx: { value: 14 },
    };
    this.fx = Array.from({ length: TILES.size }, () => ({
      owner: -1,
      from: BONE,
      to: BONE,
      turn: 1,
      lift: 0,
      base: 0,
      path: 0,
      gain: false,
      hint: false,
      trace: -1,
      riseAt: Infinity,
    }));
    const material = (vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader: PALETTE_GLSL + fragmentShader, ...extra });
    const core = new THREE.Mesh(new THREE.SphereGeometry(CORE_R, 48, 32), material(CORE_VERTEX, CORE_FRAGMENT));
    const slabs = new THREE.Mesh(slabGeometry(), material(TILE_GLSL + SLAB_VERTEX, SLAB_FRAGMENT));
    this.letters = new THREE.Mesh(new THREE.BufferGeometry(), material(TILE_GLSL + LETTER_VERTEX, LETTER_FRAGMENT, { depthTest: false, depthWrite: false }));
    slabs.frustumCulled = false;
    this.letters.frustumCulled = false;
    this.letters.renderOrder = 2;
    parent.add(core, slabs, this.letters);
  }

  view(width, height, tilePx) {
    this.uniforms.resolution.value.set(width, height);
    this.uniforms.tilePx.value = tilePx;
  }

  build(letters, own, len) {
    const atlas = glyphAtlas(letters);
    this.uniforms.glyphs.value?.dispose();
    this.uniforms.glyphs.value = atlas.texture;
    this.letters.geometry.dispose();
    this.letters.geometry = letterGeometry(letters, atlas);
    this.fx.forEach((fx, tile) => {
      fx.owner = own[tile];
      fx.from = fx.to = styleOf(own[tile]);
      fx.turn = 1;
      fx.lift = 0;
      fx.base = liftOf(own[tile], len[tile]);
      fx.riseAt = this.time + (1 - TILES.centers[tile * 3 + 1]) * RISE_SWEEP + Math.random() * 0.12;
    });
    this.delays.clear();
  }

  ripple(path) {
    path.forEach((tile, i) => this.delays.set(tile, (i * RIPPLE_S) / FLIP_S));
  }

  owners(own, len) {
    this.fx.forEach((fx, tile) => {
      if (own[tile] !== fx.owner) {
        if (fx.turn >= 0.5) fx.from = fx.to;
        fx.to = styleOf(own[tile]);
        fx.owner = own[tile];
        fx.turn = -(this.delays.get(tile) ?? 0);
      }
      fx.base = liftOf(own[tile], len[tile]);
    });
    this.delays.clear();
  }

  highlight(path, gains) {
    const order = new Map(path.map((tile, i) => [tile, i]));
    this.fx.forEach((fx, tile) => {
      const at = order.get(tile);
      fx.path = at === undefined ? 0 : at === path.length - 1 ? HEAD : PATH;
      fx.gain = gains.has(tile);
    });
  }

  traces(hues) {
    this.fx.forEach((fx, tile) => {
      fx.trace = hues.get(tile) ?? -1;
    });
  }

  hint(tile) {
    this.fx.forEach((fx, t) => {
      fx.hint = t === tile;
    });
  }

  mine(slot) {
    this.mineHue = hueOf(slot);
  }

  frame(dt) {
    this.time += dt;
    const soft = 1 - Math.exp(-dt * 9);
    const d = this.data;
    const row = TILES.size * 4;
    this.fx.forEach((fx, tile) => {
      if (fx.turn < 1) fx.turn = Math.min(1, fx.turn + dt / FLIP_S);
      const raised = fx.hint && !fx.path ? LIFT_HINT : 0;
      fx.lift += (fx.base + raised - fx.lift) * soft;
      const a = tile * 4;
      d[a] = fx.from;
      d[a + 1] = fx.to;
      d[a + 2] = fx.lift;
      d[a + 3] = Math.max(0, fx.turn);
      d[row + a] = fx.path || (fx.hint ? HINT : 0);
      d[row + a + 1] = fx.path && fx.gain ? this.mineHue + 1 : 0;
      d[row + a + 2] = Math.min(1, Math.max(0, (this.time - fx.riseAt) / RISE_S));
      d[row + a + 3] = fx.trace + 1;
    });
    this.texture.needsUpdate = true;
    this.uniforms.beat.value = (this.time * BEAT_HZ) % 1 < 0.5 ? 1 : 0;
  }
}
