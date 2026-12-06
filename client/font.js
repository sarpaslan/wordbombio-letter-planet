const STAMP = {
  A: ".####. ##..## ##..## ###### ##..## ##..## ##..##",
  B: "#####. ##..## ##..## #####. ##..## ##..## #####.",
  C: ".####. ##..## ##.... ##.... ##.... ##..## .####.",
  D: "#####. ##..## ##..## ##..## ##..## ##..## #####.",
  E: "###### ##.... ##.... #####. ##.... ##.... ######",
  F: "###### ##.... ##.... #####. ##.... ##.... ##....",
  G: ".####. ##..## ##.... ##.### ##..## ##..## .####.",
  H: "##..## ##..## ##..## ###### ##..## ##..## ##..##",
  I: "#### .##. .##. .##. .##. .##. ####",
  J: "..#### ....## ....## ....## ....## ##..## .####.",
  K: "##..## ##.##. ####.. ###... ####.. ##.##. ##..##",
  L: "##.... ##.... ##.... ##.... ##.... ##.... ######",
  M: "##...## ###.### ####### ##.#.## ##...## ##...## ##...##",
  N: "##..## ###.## ###.## ##.### ##.### ##..## ##..##",
  O: ".####. ##..## ##..## ##..## ##..## ##..## .####.",
  P: "#####. ##..## ##..## #####. ##.... ##.... ##....",
  Q: ".####. ##..## ##..## ##..## ##..## .####. ...###",
  R: "#####. ##..## ##..## #####. ##.##. ##..## ##..##",
  S: ".##### ##.... ##.... .####. ....## ....## #####.",
  T: "###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##..",
  U: "##..## ##..## ##..## ##..## ##..## ##..## .####.",
  V: "##..## ##..## ##..## ##..## ##..## .####. ..##..",
  W: "##...## ##...## ##...## ##.#.## ####### ###.### ##...##",
  X: "##..## ##..## .####. ..##.. .####. ##..## ##..##",
  Y: "##..## ##..## ##..## .####. ..##.. ..##.. ..##..",
  Z: "###### ....## ...##. ..##.. .##... ##.... ######",
  0: ".####. ##..## ##..## ##..## ##..## ##..## .####.",
  1: "..##.. .###.. ####.. ..##.. ..##.. ..##.. ######",
  2: ".####. ##..## ....## ...##. ..##.. .##... ######",
  3: "#####. ....## ....## .####. ....## ....## #####.",
  4: "...### ..#### .##.## ##..## ###### ....## ....##",
  5: "###### ##.... #####. ....## ....## ##..## .####.",
  6: ".####. ##.... ##.... #####. ##..## ##..## .####.",
  7: "###### ....## ...##. ..##.. ..##.. ..##.. ..##..",
  8: ".####. ##..## ##..## .####. ##..## ##..## .####.",
  9: ".####. ##..## ##..## .##### ....## ....## .####.",
  ":": ".. ## ## .. ## ## ..",
  "-": ".... .... .... #### .... .... ....",
  "+": "...... ..##.. ..##.. ###### ..##.. ..##.. ......",
  " ": "... ... ... ... ... ... ...",
  "Ø": ".####. ##..## ##.### ###.## ##..## ##..## .####.",
  "Æ": ".###### ##.##.. ##.##.. ######. ##.##.. ##.##.. ##.####",
  "Œ": ".###### ##.##.. ##.##.. ##.###. ##.##.. ##.##.. .######",
  "Ł": "##.... ##.... ##.##. ####.. ##.... ##.... ######",
  "Б": "###### ##.... ##.... #####. ##..## ##..## #####.",
  "Г": "###### ##.... ##.... ##.... ##.... ##.... ##....",
  "Д": "..####. .##.##. .##.##. .##.##. .##.##. ####### ##...##",
  "Ж": "##.#.## ##.#.## .#####. ..###.. .#####. ##.#.## ##.#.##",
  "З": "#####. ....## ....## .####. ....## ....## #####.",
  "И": "##..## ##..## ##.### ##.### ###.## ###.## ##..##",
  "Л": "..#### .##.## .##.## .##.## .##.## .##.## ##..##",
  "П": "###### ##..## ##..## ##..## ##..## ##..## ##..##",
  "У": "##..## ##..## ##..## .##### ....## ....## .####.",
  "Ф": "..##.. ###### #.##.# #.##.# ###### ..##.. ..##..",
  "Ц": "##..##. ##..##. ##..##. ##..##. ##..##. ####### ......#",
  "Ч": "##..## ##..## ##..## .##### ....## ....## ....##",
  "Ш": "##.#.## ##.#.## ##.#.## ##.#.## ##.#.## ##.#.## #######",
  "Щ": "##.#.##. ##.#.##. ##.#.##. ##.#.##. ##.#.##. ######## .......#",
  "Ъ": "###.... .##.... .##.... .#####. .##..## .##..## .#####.",
  "Ы": "##...## ##...## ##...## ####.## ##.#.## ##.#.## ####.##",
  "Ь": "##.... ##.... ##.... #####. ##..## ##..## #####.",
  "Э": ".####. ##..## ....## ..#### ....## ##..## .####.",
  "Ю": "##.###. ##.#.## ##.#.## ####.## ##.#.## ##.#.## ##.###.",
  "Я": ".##### ##..## ##..## .##### .##.## ##..## ##..##",
  "Є": ".####. ##..## ##.... ####.. ##.... ##..## .####.",
  "Ґ": "....## ###### ##.... ##.... ##.... ##.... ##....",
  "Γ": "###### ##.... ##.... ##.... ##.... ##.... ##....",
  "Δ": "..##.. ..##.. .####. .#..#. ##..## ##..## ######",
  "Θ": ".####. ##..## ##..## ###### ##..## ##..## .####.",
  "Λ": "..##.. ..##.. .####. .#..#. ##..## ##..## ##..##",
  "Ξ": "###### ...... ...... .####. ...... ...... ######",
  "Π": "###### ##..## ##..## ##..## ##..## ##..## ##..##",
  "Σ": "###### ##.... .##... ..##.. .##... ##.... ######",
  "Φ": "..##.. ###### #.##.# #.##.# ###### ..##.. ..##..",
  "Ψ": "##.#.## ##.#.## ##.#.## .#####. ...#... ...#... ...#...",
  "Ω": ".####. ##..## ##..## ##..## .#..#. .#..#. ##..##",
};

const STAMP_ALIKE = alike(["АВЕКМНОРСТХІ", "ABEKMHOPCTXI"], ["ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ", "ABEZHIKMNOPTYX"]);

const TINY = {
  A: ".#. #.# ### #.# #.#",
  B: "##. #.# ##. #.# ##.",
  C: ".## #.. #.. #.. .##",
  D: "##. #.# #.# #.# ##.",
  E: "### #.. ##. #.. ###",
  F: "### #.. ##. #.. #..",
  G: ".## #.. #.# #.# .##",
  H: "#.# #.# ### #.# #.#",
  I: "### .#. .#. .#. ###",
  J: "..# ..# ..# #.# .#.",
  K: "#.# #.# ##. #.# #.#",
  L: "#.. #.. #.. #.. ###",
  M: "#...# ##.## #.#.# #...# #...#",
  N: "#..# ##.# #.## #..# #..#",
  O: ".#. #.# #.# #.# .#.",
  P: "##. #.# ##. #.. #..",
  Q: ".#. #.# #.# .## ..#",
  R: "##. #.# ##. #.# #.#",
  S: ".## #.. .#. ..# ##.",
  T: "### .#. .#. .#. .#.",
  U: "#.# #.# #.# #.# ###",
  V: "#.# #.# #.# #.# .#.",
  W: "#...# #...# #.#.# ##.## #...#",
  X: "#.# #.# .#. #.# #.#",
  Y: "#.# #.# .#. .#. .#.",
  Z: "### ..# .#. #.. ###",
  0: "### #.# #.# #.# ###",
  1: ".#. ##. .#. .#. ###",
  2: "##. ..# .#. #.. ###",
  3: "##. ..# .#. ..# ##.",
  4: "#.# #.# ### ..# ..#",
  5: "### #.. ##. ..# ##.",
  6: ".## #.. ### #.# ###",
  7: "### ..# .#. .#. .#.",
  8: "### #.# ### #.# ###",
  9: "### #.# ### ..# ##.",
  " ": ".. .. .. .. ..",
  ".": ". . . . #",
  ",": ".. .. .. .# #.",
  "!": "# # # . #",
  "?": "##. ..# .#. ... .#.",
  "'": "# # . . .",
  '"': "#.# #.# ... ... ...",
  "-": "... ... ### ... ...",
  "+": "... .#. ### .#. ...",
  ":": ". # . # .",
  "/": "..# ..# .#. #.. #..",
  "(": ".# #. #. #. .#",
  ")": "#. .# .# .# #.",
  _: "... ... ... ... ###",
  "#": "#.# ### #.# ### #.#",
  "%": "#.# ..# .#. #.. #.#",
  "&": ".#. #.# .#. #.# .##",
  "*": "#.# .#. #.# ... ...",
  "=": "... ### ... ### ...",
  "<": "..# .#. #.. .#. ..#",
  ">": "#.. .#. ..# .#. #..",
};

const TINY_ALIKE = alike(["ØŁĐÐ", "OLDD"]);

const ABOVE = {
  0x300: ".##... ..##..",
  0x301: "...##. ..##..",
  0x302: "..##.. .#..#.",
  0x303: ".##..# #..##.",
  0x304: "...... .####.",
  0x306: "#....# .####.",
  0x307: "...... ..##..",
  0x308: "...... ##..##",
  0x30a: "..##.. ..##..",
  0x30b: ".##.## ##.##.",
  0x30c: ".#..#. ..##..",
};

const BELOW = {
  0x326: "..##.. .##...",
  0x327: "..##.. .##...",
  0x328: "...##. ...###",
};

const ACCENT_ROWS = 3;
const RASTER_PX = 64;
const RASTER_INK = 0.4;

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function alike(...pairs) {
  const map = {};
  for (const [from, to] of pairs) Array.from(from).forEach((ch, i) => (map[ch] = to[i]));
  return map;
}

function parse(art, y = 0) {
  const rows = art.split(" ");
  const w = rows[0].length;
  const bits = new Uint8Array(w * rows.length);
  rows.forEach((row, r) => {
    for (let c = 0; c < w; c++) if (row[c] === "#") bits[r * w + c] = 1;
  });
  return { w, h: rows.length, y, bits };
}

function stack(base, accent, above) {
  const w = Math.max(base.w, accent.w);
  const lead = above ? ACCENT_ROWS : 0;
  const h = base.h + (above ? ACCENT_ROWS : accent.h);
  const bits = new Uint8Array(w * h);
  const put = (glyph, x0, y0) => {
    for (let r = 0; r < glyph.h; r++) for (let c = 0; c < glyph.w; c++) if (glyph.bits[r * glyph.w + c]) bits[(y0 + r) * w + x0 + c] = 1;
  };
  put(base, (w - base.w) >> 1, lead);
  put(accent, (w - accent.w) >> 1, above ? 0 : base.h);
  return { w, h, y: -lead, bits };
}

let pad = null;
let capPx = 0;

function raster(grapheme, body, maxW, above, below) {
  if (!pad) {
    const canvas = document.createElement("canvas");
    canvas.width = RASTER_PX * 4;
    canvas.height = RASTER_PX * 3;
    pad = canvas.getContext("2d", { willReadFrequently: true });
    pad.font = `700 ${RASTER_PX}px system-ui, sans-serif`;
    pad.textBaseline = "alphabetic";
    capPx = pad.measureText("H").actualBoundingBoxAscent || RASTER_PX * 0.7;
  }
  const W = pad.canvas.width;
  const H = pad.canvas.height;
  const baseline = RASTER_PX * 2;
  pad.clearRect(0, 0, W, H);
  pad.fillText(grapheme, RASTER_PX, baseline);
  const data = pad.getImageData(0, 0, W, H).data;
  let x0 = W;
  let x1 = -1;
  let y0 = H;
  let y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] < 80) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return { w: 3, h: body, y: 0, bits: new Uint8Array(3 * body) };
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const scale = Math.min(body / capPx, maxW / bw, (body + above + below) / bh);
  const w = Math.max(1, Math.round(bw * scale));
  const h = Math.max(1, Math.round(bh * scale));
  const top = Math.max(-above, Math.min(Math.round(body - (baseline - y0) * scale), body + below - h));
  const bits = new Uint8Array(w * h);
  for (let ty = 0; ty < h; ty++) {
    const sy0 = y0 + Math.floor((ty * bh) / h);
    const sy1 = Math.max(sy0 + 1, y0 + Math.floor(((ty + 1) * bh) / h));
    for (let tx = 0; tx < w; tx++) {
      const sx0 = x0 + Math.floor((tx * bw) / w);
      const sx1 = Math.max(sx0 + 1, x0 + Math.floor(((tx + 1) * bw) / w));
      let sum = 0;
      for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) sum += data[(y * W + x) * 4 + 3];
      if (sum > RASTER_INK * 255 * (sy1 - sy0) * (sx1 - sx0)) bits[ty * w + tx] = 1;
    }
  }
  return { w, h, y: top, bits };
}

function font({ art, alike, body, accents, room }) {
  const drawn = new Map();
  const known = new Map();

  const plain = (ch) => {
    const key = alike[ch] ?? ch;
    if (!Object.hasOwn(art, key)) return null;
    let glyph = drawn.get(key);
    if (!glyph) drawn.set(key, (glyph = parse(art[key])));
    return glyph;
  };

  const build = (grapheme) => {
    const whole = plain(grapheme);
    if (whole) return { glyph: whole, exact: true };
    const [first, ...marks] = Array.from(grapheme.normalize("NFD"));
    const base = plain(first);
    if (base && !accents) return { glyph: base, exact: false };
    if (base && marks.length === 1) {
      const mark = marks[0].codePointAt(0);
      if (Object.hasOwn(ABOVE, mark)) return { glyph: stack(base, parse(ABOVE[mark]), true), exact: true };
      if (Object.hasOwn(BELOW, mark)) return { glyph: stack(base, parse(BELOW[mark]), false), exact: true };
    }
    const glyph = raster(grapheme, room.body, room.width, room.above, room.below);
    glyph.y += (body - room.body) >> 1;
    return { glyph, exact: false };
  };

  const find = (grapheme) => {
    let entry = known.get(grapheme);
    if (!entry) known.set(grapheme, (entry = build(grapheme)));
    return entry;
  };

  return {
    glyph: (grapheme) => find(grapheme).glyph,
    exact: (grapheme) => find(grapheme).exact,
    shape: (text) => Array.from(graphemes.segment(text), (part) => find(part.segment).glyph),
  };
}

export const stamp = font({ art: STAMP, alike: STAMP_ALIKE, body: 7, accents: true, room: { body: 7, width: 9, above: 3, below: 2 } });
export const tiny = font({ art: TINY, alike: TINY_ALIKE, body: 5, accents: false, room: { body: 7, width: 8, above: 1, below: 1 } });

export function widthOf(glyphs, gap = 1) {
  let width = 0;
  for (const glyph of glyphs) width += glyph.w + gap;
  return Math.max(0, width - gap);
}

export function clip(glyphs, room, gap = 1) {
  if (widthOf(glyphs, gap) <= room) return glyphs;
  const dots = tiny.shape("..");
  const kept = [];
  let width = widthOf(dots, gap);
  for (const glyph of glyphs) {
    if (width + glyph.w + gap > room) break;
    kept.push(glyph);
    width += glyph.w + gap;
  }
  while (kept.length && !kept[kept.length - 1].bits.includes(1)) kept.pop();
  return [...kept, ...dots];
}

export function splitOf(text) {
  return Array.from(graphemes.segment(text), (part) => part.segment);
}
