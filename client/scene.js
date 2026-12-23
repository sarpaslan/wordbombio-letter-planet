import * as THREE from "./vendor/three.module.min.js";
import { Sparks } from "./fx.js";
import { Links } from "./links.js";
import { Orbit } from "./orbit.js";
import { paletteBytes, SIZE } from "./palette.js";
import { Sky } from "./sky.js";
import { centerOf, centroid } from "./space.js";
import { FACE_SPAN, Tiles } from "./tiles.js";

const FOV = 24;
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const SHORT_SIDE = 180;
const SMALL_SIDE = 125;
const CLOSE_UP = 1.5;
const FINALE_TILES = 90;
const FINALE_STEP_MS = 22;

const BLIT_VERTEX = `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const BLIT_FRAGMENT = `
uniform sampler2D palette;
uniform sampler2D world;
uniform sampler2D sky;
uniform sampler2D hud;
uniform ivec2 low;
uniform int zoom;
uniform int tall;

int entry(sampler2D layer, ivec2 at) {
  return int(texelFetch(layer, at, 0).r * 255.0 + 0.5);
}

void main() {
  ivec2 device = ivec2(gl_FragCoord.xy);
  ivec2 at = min(ivec2(device.x, tall - 1 - device.y) / zoom, low - 1);
  int over = entry(hud, at);
  vec4 scene = texelFetch(world, ivec2(at.x, low.y - 1 - at.y), 0);
  int index = over < ${SIZE} ? over : entry(sky, at);
  gl_FragColor = over >= ${SIZE} && scene.a > 0.5 ? vec4(scene.rgb, 1.0) : vec4(texelFetch(palette, ivec2(index, 0), 0).rgb, 1.0);
}
`;

function layerTexture(layer) {
  const texture = new THREE.DataTexture(layer.data, layer.w, layer.h, THREE.RedFormat, THREE.UnsignedByteType);
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

export class PlanetScene {
  constructor(canvas, overlay, onTap) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.view = { w: 1, h: 1, planet: { x: 0, y: 0, r: 1 } };
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 0);
    canvas.addEventListener("webglcontextrestored", () => this.renderer.setClearColor(0x000000, 0));
    this.target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.palette = new THREE.DataTexture(paletteBytes(), SIZE, 2, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.palette.needsUpdate = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    this.globe = new THREE.Group();
    this.scene.add(this.globe);
    this.sky = new Sky();
    this.tiles = new Tiles(this.globe, this.palette);
    this.links = new Links(this.globe, this.tiles.uniforms);
    this.sparks = new Sparks(this.globe, this.palette);
    this.orbit = new Orbit(this.globe, this.camera, canvas, onTap);
    this.uniforms = {
      palette: { value: this.palette },
      world: { value: this.target.texture },
      sky: { value: null },
      hud: { value: null },
      low: { value: new THREE.Vector2(1, 1) },
      zoom: { value: 1 },
      tall: { value: 1 },
    };
    const screen = new THREE.BufferGeometry();
    screen.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.blit = new THREE.Mesh(screen, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: BLIT_VERTEX, fragmentShader: BLIT_FRAGMENT, depthTest: false, depthWrite: false }));
    this.blit.frustumCulled = false;
    this.flat = new THREE.Camera();
    const watcher = new ResizeObserver((entries) => this.resize(entries[0]));
    try {
      watcher.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      watcher.observe(canvas);
    }
    this.resize(null);
  }

  closeUp(on) {
    this.orbit.zoom = on ? CLOSE_UP : 1;
    this.resize(this.box);
  }

  resize(entry) {
    this.box = entry;
    const ratio = window.devicePixelRatio || 1;
    const box = entry?.devicePixelContentBoxSize?.[0];
    const wide = Math.max(1, box ? box.inlineSize : Math.round(this.canvas.clientWidth * ratio));
    const tall = Math.max(1, box ? box.blockSize : Math.round(this.canvas.clientHeight * ratio));
    const short = Math.min(wide, tall);
    const zoom = Math.max(1, Math.floor(short / SHORT_SIDE), Math.min(2, Math.floor(short / SMALL_SIDE)));
    const w = Math.ceil(wide / zoom);
    const h = Math.ceil(tall / zoom);
    this.renderer.setSize(wide, tall, false);
    this.target.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.orbit.fit(w, h);
    const far = this.orbit.fitted;
    const planet = {
      x: w / 2,
      y: h / 2 - (this.orbit.rise / (far * HALF)) * (h / 2),
      r: h / 2 / (HALF * Math.sqrt(far * far - 1)),
    };
    this.view = { w: Math.max(1, Math.floor(wide / zoom)), h: Math.max(1, Math.floor(tall / zoom)), planet };
    this.sky.resize(w, h, planet);
    this.overlay.resize(w, h);
    this.uniforms.sky.value?.dispose();
    this.uniforms.hud.value?.dispose();
    this.uniforms.sky.value = layerTexture(this.sky.layer);
    this.uniforms.hud.value = layerTexture(this.overlay);
    this.uniforms.low.value.set(w, h);
    this.uniforms.zoom.value = zoom;
    this.uniforms.tall.value = tall;
  }

  pixelAt(e) {
    const scale = this.canvas.width / Math.max(1, this.canvas.clientWidth) / this.uniforms.zoom.value;
    return { x: Math.floor(e.clientX * scale), y: Math.floor(e.clientY * scale) };
  }

  focus(path, rate, punch = 0) {
    if (!path.length) return;
    this.orbit.look(centroid(path), rate);
    if (punch) this.orbit.punch(punch);
  }

  burst(path, color, count) {
    for (const tile of path) this.sparks.burst(centerOf(tile), color, count);
  }

  finale(tiles, color) {
    this.orbit.punch(-0.12);
    const picked = [...tiles].sort(() => Math.random() - 0.5).slice(0, FINALE_TILES);
    picked.forEach((tile, i) => setTimeout(() => this.sparks.burst(centerOf(tile), color, 6, 1.3), i * FINALE_STEP_MS));
  }

  frame(dt, hold) {
    const { width, height } = this.target;
    this.orbit.frame(dt, hold);
    this.tiles.view(width, height, (FACE_SPAN * height) / (2 * HALF * (this.camera.position.z - 1)));
    this.tiles.frame(dt);
    this.links.frame(dt);
    this.sparks.frame(dt);
    if (this.sky.frame(dt)) this.uniforms.sky.value.needsUpdate = true;
    this.uniforms.hud.value.needsUpdate = true;
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.blit, this.flat);
  }
}
