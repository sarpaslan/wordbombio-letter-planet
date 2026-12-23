import { clip, splitOf, stamp, tiny, widthOf } from "./font.js";
import { BONE, DUSK, GOLD, hueOf, INK, patternOf, TAN, textOn, TOMATO, WHITE } from "./palette.js";
import { CHECKER, Layer, SOLID } from "./pixels.js";
import { ENTER, POINTER } from "./sprites.js";
import { upper } from "./typing.js";

const FEED_MAX = 4;
const FEED_MS = 4500;
const FADE_MS = 500;
const FLASH_MS = 1600;
const BUMP_MS = 160;
const SHAKE_MS = 320;
const SHAKE = [-2, 2, -2, 2, -1, 1, 0];
const POP_MS = 50;
const BLINK_MS = 550;
const EDGE = 3;
const KEY_W = 11;
const KEY_GAP = 1;
const CHIP_H = 12;
const CHIP_MIN = 14;
const ROW = 13;
const LINE = 7;
const BODY = 7;
const SCORES_SHARE = 0.56;
const ROWS_MIN = 3;

function wrap(text, room) {
  const lines = [];
  let line = [];
  for (const word of text.toUpperCase().split(" ")) {
    const next = tiny.shape([...line, word].join(" "));
    if (line.length && widthOf(next) > room) {
      lines.push(tiny.shape(line.join(" ")));
      line = [word];
    } else {
      line.push(word);
    }
  }
  if (line.length) lines.push(tiny.shape(line.join(" ")));
  return lines;
}

export class Hud {
  constructor() {
    this.layer = new Layer();
    this.time = { phase: "wait", left: 0, total: 0 };
    this.rows = new Map();
    this.order = [];
    this.spots = [];
    this.news = [];
    this.keys = [];
    this.ready = false;
    this.mine = -1;
    this.shakeAt = -Infinity;
    this.calm = "";
    this.loud = "";
    this.flashUntil = 0;
    this.wrapped = { text: "", room: 0, lines: [] };
  }

  clock(phase, seconds, total) {
    this.time = { phase, left: phase === "wait" ? total : Math.max(0, seconds), total };
  }

  scores(rows) {
    const keep = new Set(rows.map((r) => r.sid));
    for (const sid of [...this.rows.keys()]) if (!keep.has(sid)) this.rows.delete(sid);
    for (const r of rows) {
      let row = this.rows.get(r.sid);
      if (!row) this.rows.set(r.sid, (row = { y: null, tiles: r.tiles, bumpAt: -Infinity, name: "", glyphs: [] }));
      if (row.name !== r.name) {
        row.name = r.name;
        row.glyphs = tiny.shape(upper(r.name, wb.locale));
      }
      if (r.tiles > row.tiles) row.bumpAt = performance.now();
      row.tiles = r.tiles;
      row.slot = r.slot;
      row.me = r.me;
    }
    this.order = rows.map((r) => r.sid);
  }

  playerAt({ x, y }) {
    return this.spots.find((spot) => x >= spot.x && y >= spot.y && y < spot.y + ROW)?.sid ?? "";
  }

  feed(slot, name, word, gained) {
    this.news.unshift({ slot, who: tiny.shape(upper(name, wb.locale)), word: tiny.shape(word), gain: tiny.shape(`+${gained}`), at: performance.now() });
    this.news.length = Math.min(this.news.length, FEED_MAX);
  }

  tray(text, tracedTo, ready, slot) {
    const now = performance.now();
    let at = 0;
    this.keys = splitOf(text).map((part, i) => {
      at += part.length;
      const old = this.keys[i];
      return { part, glyph: stamp.glyph(part), bad: at > tracedTo, born: old?.part === part ? old.born : now };
    });
    this.ready = ready;
    this.mine = slot;
  }

  status(text) {
    this.calm = text;
  }

  flash(text) {
    this.loud = text;
    this.flashUntil = performance.now() + FLASH_MS;
  }

  shake() {
    this.shakeAt = performance.now();
  }

  draw(now, view, dt) {
    this.layer.clear();
    const dockTop = this.drawDock(now, view);
    this.drawFeed(now, view, dockTop);
    this.drawClock();
    this.drawScores(now, view, dt);
  }

  drawClock() {
    const { phase, left, total } = this.time;
    const whole = Math.ceil(left);
    const glyphs = stamp.shape(total ? `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}` : "-:--");
    const late = phase === "play" && left <= 10;
    const tick = late && left > 0 && left % 1 > 0.82;
    const w = widthOf(glyphs) + 8;
    const h = BODY + 8;
    const live = phase === "play";
    this.layer.plate(EDGE, EDGE, w, h, tick ? WHITE : late ? TOMATO : live ? BONE : TAN, live && !late ? TAN : INK);
    this.layer.run(glyphs, EDGE + 4, EDGE + 3, late && !tick ? WHITE : INK);
    const room = w - 2;
    this.layer.rect(EDGE + 1, EDGE + h + 1, room, 2, DUSK);
    this.layer.rect(EDGE + 1, EDGE + h + 1, total ? Math.round((room * left) / total) : 0, 2, late ? TOMATO : BONE);
  }

  drawScores(now, view, dt) {
    const clear = view.w >= view.h ? view.h * SCORES_SHARE : view.planet.y - view.planet.r - EDGE;
    const room = Math.max(ROWS_MIN, Math.floor(clear / ROW));
    let shown = this.order;
    if (shown.length > room) {
      const mine = shown.find((sid) => this.rows.get(sid).me);
      shown = shown.slice(0, room);
      if (mine && !shown.includes(mine)) shown[room - 1] = mine;
    }
    const glide = 1 - Math.exp(-dt * 16);
    const nameRoom = Math.max(24, Math.min(72, Math.floor(view.w * 0.3)));
    const listed = new Set(shown);
    for (const [sid, row] of this.rows) if (!listed.has(sid)) row.y = null;
    this.spots = shown.map((sid, i) => {
      const row = this.rows.get(sid);
      const target = EDGE + i * ROW;
      row.y = row.y === null ? target : Math.abs(target - row.y) < 0.5 ? target : row.y + (target - row.y) * glide;
      const bumped = now - row.bumpAt < BUMP_MS;
      const y = Math.round(row.y) - (bumped ? 1 : 0);
      const hue = hueOf(row.slot);
      const digits = stamp.shape(String(row.tiles));
      const w = Math.max(CHIP_MIN, widthOf(digits) + 6);
      const x = view.w - EDGE - w;
      this.layer.plate(x, y, w, CHIP_H, bumped ? WHITE : hue, bumped ? hue : INK, row.me ? WHITE : INK, 1);
      if (!bumped) this.stripes(x + 1, y + 1, w - 2, CHIP_H - 3, patternOf(row.slot));
      const digitX = x + ((w - widthOf(digits)) >> 1);
      if (patternOf(row.slot) && !bumped) this.layer.text(digits, digitX, y + 2, WHITE);
      else this.layer.run(digits, digitX, y + 2, bumped ? INK : textOn(hue));
      const name = clip(row.glyphs, nameRoom);
      const nameX = x - 3 - widthOf(name);
      this.layer.text(name, nameX, y + 3, row.me ? WHITE : TAN);
      if (row.me) this.mark(POINTER, nameX - 6, y + 3, WHITE);
      return { sid, x: nameX, y };
    });
  }

  stripes(x, y, w, h, pattern) {
    if (pattern === 1) for (let r = 1; r < h; r += 3) this.layer.rect(x, y + r, w, 1, WHITE);
    if (pattern === 2) for (let c = 1; c < w; c += 3) this.layer.rect(x + c, y, 1, h, WHITE);
  }

  mark(rows, x, y, color) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.layer.art(rows, x + dx, y + dy, { "#": INK });
    this.layer.art(rows, x, y, { "#": color });
  }

  drawFeed(now, view, dockTop) {
    this.news = this.news.filter((item) => now - item.at < FEED_MS + FADE_MS);
    const nameRoom = Math.max(20, Math.floor(view.w * 0.14));
    const wordRoom = Math.max(28, Math.floor(view.w * 0.2));
    const top = dockTop - 4 - this.news.length * (LINE + 1);
    this.news.forEach((item, i) => {
      const age = now - item.at;
      const mask = age > FEED_MS ? CHECKER : SOLID;
      const slide = age < POP_MS ? -4 : age < POP_MS * 2 ? -2 : 0;
      const y = top + i * (LINE + 1);
      let x = EDGE + slide;
      this.layer.rect(x, y, 5, 5, INK, mask);
      this.layer.rect(x + 1, y + 1, 3, 3, hueOf(item.slot), mask);
      x += 8;
      for (const [glyphs, color, room] of [[item.who, TAN, nameRoom], [item.word, WHITE, wordRoom], [item.gain, GOLD, 40]]) {
        const fit = clip(glyphs, room);
        this.layer.text(fit, x, y, color, mask);
        x += widthOf(fit) + 4;
      }
    });
  }

  drawDock(now, view) {
    const room = Math.max(40, view.w - 8);
    const text = now < this.flashUntil ? this.loud : this.calm;
    if (this.wrapped.text !== text || this.wrapped.room !== room) this.wrapped = { text, room, lines: wrap(text, room) };
    const lines = this.wrapped.lines;
    const statusTop = view.h - EDGE - Math.max(1, lines.length) * LINE + 2;
    lines.forEach((glyphs, i) => {
      this.layer.text(glyphs, (view.w - widthOf(glyphs)) >> 1, statusTop + i * LINE, now < this.flashUntil ? TOMATO : BONE);
    });

    const hue = hueOf(this.mine);
    const count = this.keys.length + (this.ready ? 1 : 0);
    const perRow = Math.max(1, Math.floor((view.w - EDGE * 2 + KEY_GAP) / (KEY_W + KEY_GAP)));
    const rise = Math.max(0, ...this.keys.map((key) => -key.glyph.y));
    const drop = Math.max(0, ...this.keys.map((key) => key.glyph.y + key.glyph.h - BODY));
    const keyH = BODY + 6 + rise + drop;
    const rows = Math.max(1, Math.ceil(count / perRow));
    const trayTop = statusTop - 3 - rows * (keyH + 1);
    const shakeAge = now - this.shakeAt;
    const shake = shakeAge < SHAKE_MS ? SHAKE[Math.floor((shakeAge / SHAKE_MS) * SHAKE.length)] : 0;
    const blink = Math.floor(now / BLINK_MS) % 2 === 0;

    if (!count) {
      const x = (view.w - KEY_W) >> 1;
      this.layer.plate(x, trayTop, KEY_W, keyH, DUSK, INK);
      if (blink && wb.focused !== false) this.layer.rect(x + 3, trayTop + keyH - 6, KEY_W - 6, 2, BONE);
      return trayTop;
    }

    for (let i = 0; i < count; i++) {
      const line = Math.floor(i / perRow);
      const inLine = Math.min(perRow, count - line * perRow);
      const x = ((view.w - inLine * (KEY_W + KEY_GAP) + KEY_GAP) >> 1) + (i % perRow) * (KEY_W + KEY_GAP) + shake;
      const key = this.keys[i];
      const age = key ? now - key.born : Infinity;
      const y = trayTop + line * (keyH + 1) + (age < POP_MS ? 2 : age < POP_MS * 2 ? 1 : 0);
      if (!key) {
        const pressed = blink ? 1 : 0;
        this.layer.plate(x, y + pressed, KEY_W, keyH - pressed, hue, INK, INK, 2 - pressed);
        this.layer.art(ENTER, x + 2, y + pressed + ((keyH - 2 - ENTER.length) >> 1), { "#": textOn(hue) });
      } else {
        const glyph = key.glyph;
        if (key.bad) this.layer.plate(x, y, KEY_W, keyH, DUSK, INK);
        else this.layer.plate(x, y, KEY_W, keyH, this.ready ? WHITE : BONE, this.ready ? hue : TAN);
        this.layer.glyph(glyph, x + ((KEY_W - glyph.w) >> 1), y + 2 + rise, key.bad ? TOMATO : INK);
      }
    }
    return trayTop;
  }
}
