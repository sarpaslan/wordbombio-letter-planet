export const INK = 0;
export const NIGHT = 1;
export const DUSK = 2;
export const TAN = 3;
export const BONE = 4;
export const WHITE = 5;
export const TOMATO = 6;
export const GOLD = 7;
export const TEAL = 8;
export const WINE = 9;
export const BLUE = 10;
export const MOSS = 11;
export const PINK = 12;
export const WALNUT = 13;
export const CLEAR = 255;

export const SIZE = 16;

const COLORS = [
  0x0e1a1f, 0x183540, 0x2c5a63, 0xb89f73, 0xead9b0, 0xfff7e4, 0xe5533c, 0xf4b63f,
  0x35b5a1, 0x8f3d63, 0x4d8fd6, 0x86b84a, 0xf291ad, 0xa8713f,
];
const SHADES = [INK, INK, INK, INK, TAN, BONE, INK, INK, INK, INK, INK, INK, INK, INK];
const PALE_TEXT = new Set([INK, NIGHT, DUSK, WINE]);
const HUES = [TOMATO, GOLD, TEAL, WINE, BLUE, MOSS, PINK, WALNUT];
const PATTERNS = 3;

export function hueOf(slot) {
  return slot >= 0 ? HUES[slot % HUES.length] : BONE;
}

export function patternOf(slot) {
  return slot >= 0 ? Math.floor(slot / HUES.length) % PATTERNS : 0;
}

export function styleOf(slot) {
  return hueOf(slot) + SIZE * patternOf(slot);
}

export function textOn(color) {
  return PALE_TEXT.has(color) ? WHITE : INK;
}

export function paletteBytes() {
  const bytes = new Uint8Array(SIZE * 2 * 4);
  COLORS.forEach((hex, i) => {
    bytes[i * 4] = hex >> 16;
    bytes[i * 4 + 1] = (hex >> 8) & 255;
    bytes[i * 4 + 2] = hex & 255;
    bytes[i * 4 + 3] = PALE_TEXT.has(i) ? 255 : 0;
    bytes[(SIZE + i) * 4] = SHADES[i];
    bytes[(SIZE + i) * 4 + 3] = 255;
  });
  return bytes;
}
