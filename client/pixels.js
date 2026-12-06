import { CLEAR, INK } from "./palette.js";

export const SOLID = 0;
export const CHECKER = 1;

const AROUND = [-1, -1, 0, -1, 1, -1, -1, 0, 1, 0, -1, 1, 0, 1, 1, 1];

function shows(x, y, mask) {
  return mask === SOLID || ((x + y) & 1) === 0;
}

export class Layer {
  constructor() {
    this.w = 0;
    this.h = 0;
    this.data = new Uint8Array(0);
  }

  resize(w, h) {
    if (w === this.w && h === this.h) return false;
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h).fill(CLEAR);
    return true;
  }

  clear(color = CLEAR) {
    this.data.fill(color);
  }

  dot(x, y, color) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = color;
  }

  rect(x, y, w, h, color, mask = SOLID) {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let py = y0; py < y1; py++) {
      const row = py * this.w;
      if (mask === SOLID) this.data.fill(color, row + x0, row + Math.max(x0, x1));
      else for (let px = x0; px < x1; px++) if (shows(px, py, mask)) this.data[row + px] = color;
    }
  }

  line(x0, y0, x1, y1, color, mask = SOLID) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      if (mask === CHECKER && i % 2) continue;
      this.dot(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), color);
    }
  }

  plate(x, y, w, h, face, edge, rim = INK, depth = 2) {
    this.rect(x + 1, y, w - 2, 1, rim);
    this.rect(x + 1, y + h - 1, w - 2, 1, rim);
    this.rect(x, y + 1, 1, h - 2, rim);
    this.rect(x + w - 1, y + 1, 1, h - 2, rim);
    this.rect(x + 1, y + 1, w - 2, h - 2, face);
    if (edge < 0) this.rect(x + 1, y + h - 1 - depth, w - 2, depth, INK, CHECKER);
    else this.rect(x + 1, y + h - 1 - depth, w - 2, depth, edge);
  }

  glyph(glyph, x, y, color, mask = SOLID) {
    const top = y + glyph.y;
    for (let r = 0; r < glyph.h; r++) {
      for (let c = 0; c < glyph.w; c++) {
        if (glyph.bits[r * glyph.w + c] && shows(x + c, top + r, mask)) this.dot(x + c, top + r, color);
      }
    }
  }

  text(glyphs, x, y, color, rim = -1, mask = SOLID) {
    if (rim >= 0) {
      for (let i = 0; i < AROUND.length; i += 2) this.run(glyphs, x + AROUND[i], y + AROUND[i + 1], rim, mask);
    }
    this.run(glyphs, x, y, color, mask);
  }

  run(glyphs, x, y, color, mask) {
    let at = x;
    for (const glyph of glyphs) {
      this.glyph(glyph, at, y, color, mask);
      at += glyph.w + 1;
    }
  }

  art(rows, x, y, key) {
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const color = key[row[c]];
        if (color !== undefined) this.dot(x + c, y + r, color);
      }
    });
  }
}
