import { DUSK, NIGHT } from "./palette.js";
import { CHECKER, Layer } from "./pixels.js";
import { GLINT, KEY, MOON, PLUS, SIGNS, SPECK, STAR } from "./sprites.js";

const SEED = 5417;
const AREA_PER_STAR = 950;
const TICK_S = 0.125;
const MOON_YEAR_S = 56;
const MOON_FAR = 1.6;
const MOON_NEAR = 1.2;
const MOON_TILT = 0.2;
const SIGN_STEP = 3;
const SIGN_SPOTS = { wide: [[0.15, 0.36], [0.86, 0.68]], tall: [[0.2, 0.2], [0.78, 0.8]] };

function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function kindOf(roll) {
  if (roll < 0.6) return { lit: SPECK, dim: null };
  if (roll < 0.88) return { lit: STAR, dim: SPECK };
  if (roll < 0.975) return { lit: PLUS, dim: STAR };
  return { lit: GLINT, dim: PLUS };
}

export class Sky {
  constructor() {
    this.layer = new Layer();
    this.stars = [];
    this.planet = { x: 0, y: 0, r: 1 };
    this.time = 0;
    this.tick = -1;
    this.stamp = "";
    const first = Math.floor(Math.random() * SIGNS.length);
    this.signs = [first, (first + 1 + Math.floor(Math.random() * (SIGNS.length - 1))) % SIGNS.length];
  }

  resize(width, height, planet) {
    this.layer.resize(width, height);
    this.planet = planet;
    const roll = dice(SEED);
    const count = Math.round((width * height) / AREA_PER_STAR);
    this.stars = Array.from({ length: count }, () => ({
      x: Math.floor(roll() * width),
      y: Math.floor(roll() * height),
      ...kindOf(roll()),
      every: 2.5 + roll() * 5,
      phase: roll(),
    }));
    this.stamp = "";
    this.tick = -1;
  }

  sign(strokes, [fx, fy]) {
    const x = Math.round(this.layer.w * fx) - SIGN_STEP * 2;
    const y = Math.round(this.layer.h * fy) - SIGN_STEP * 3;
    const at = ([px, py]) => [x + px * SIGN_STEP, y + py * SIGN_STEP];
    for (const stroke of strokes) {
      for (let i = 1; i < stroke.length; i++) this.layer.line(...at(stroke[i - 1]), ...at(stroke[i]), DUSK, CHECKER);
    }
    for (const stroke of strokes) for (const point of stroke) this.layer.art(STAR, ...at(point), KEY);
    this.layer.art(PLUS, ...at(strokes[0][0]).map((v) => v - 1), KEY);
  }

  moon() {
    const { x, y, r } = this.planet;
    const wide = this.layer.w >= this.layer.h;
    const turn = (this.time / MOON_YEAR_S) * Math.PI * 2;
    const along = Math.cos(turn) * r * MOON_FAR;
    const across = Math.sin(turn) * r * MOON_NEAR;
    const u = along * Math.cos(MOON_TILT) - across * Math.sin(MOON_TILT);
    const v = along * Math.sin(MOON_TILT) + across * Math.cos(MOON_TILT);
    return wide ? [Math.round(x + u), Math.round(y - v)] : [Math.round(x + v), Math.round(y + u)];
  }

  frame(dt) {
    this.time += dt;
    const tick = Math.floor(this.time / TICK_S);
    if (tick === this.tick) return false;
    this.tick = tick;
    const [mx, my] = this.moon();
    const at = tick * TICK_S;
    let stamp = `${mx},${my}`;
    for (const star of this.stars) {
      star.on = (at / star.every + star.phase) % 1 > 0.16;
      stamp += star.on ? "1" : "0";
    }
    if (stamp === this.stamp) return false;
    this.stamp = stamp;
    this.layer.clear(NIGHT);
    const spots = this.layer.w >= this.layer.h ? SIGN_SPOTS.wide : SIGN_SPOTS.tall;
    this.signs.forEach((sign, i) => this.sign(SIGNS[sign], spots[i]));
    for (const star of this.stars) {
      const art = star.on ? star.lit : star.dim;
      if (art) this.layer.art(art, star.x - (art[0].length >> 1), star.y - (art.length >> 1), KEY);
    }
    this.layer.art(MOON, mx - (MOON[0].length >> 1), my - (MOON.length >> 1), KEY);
    return true;
  }
}
