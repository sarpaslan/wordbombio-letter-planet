import * as THREE from "./vendor/three.module.min.js";
import { stamp, tiny } from "./font.js";

const BIG = { w: 11, h: 15, top: 4 };
const SMALL = { w: 7, h: 7, top: 1 };
const SLOT_W = BIG.w;
const SLOT_H = BIG.h + SMALL.h;

function press(data, side, x, y, cell, glyph) {
  const left = x + ((cell.w - glyph.w) >> 1);
  const mark = (px, py, channel) => {
    if (px >= x && py >= y && px < x + cell.w && py < y + cell.h) data[(py * side + px) * 4 + channel] = 255;
  };
  for (let r = 0; r < glyph.h; r++) {
    for (let c = 0; c < glyph.w; c++) {
      if (!glyph.bits[r * glyph.w + c]) continue;
      const px = left + c;
      const py = y + cell.h - 1 - (cell.top + glyph.y + r);
      mark(px, py, 0);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mark(px + dx, py + dy, 1);
    }
  }
}

export function glyphAtlas(letters) {
  const unique = [...new Set(letters)];
  const columns = Math.max(1, Math.ceil(Math.sqrt((unique.length * SLOT_H) / SLOT_W)));
  const rows = Math.ceil(unique.length / columns);
  const side = Math.max(columns * SLOT_W, rows * SLOT_H);
  const data = new Uint8Array(side * side * 4);
  const big = new Map();
  const small = new Map();
  unique.forEach((letter, i) => {
    const x = (i % columns) * SLOT_W;
    const y = Math.floor(i / columns) * SLOT_H;
    press(data, side, x, y, BIG, stamp.glyph(letter));
    big.set(letter, [x, y, BIG.w, BIG.h]);
    small.set(letter, big.get(letter));
    if (!tiny.exact(letter)) return;
    press(data, side, x, y + BIG.h, SMALL, tiny.glyph(letter));
    small.set(letter, [x, y + BIG.h, SMALL.w, SMALL.h]);
  });
  const texture = new THREE.DataTexture(data, side, side, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.needsUpdate = true;
  return { texture, big, small };
}
