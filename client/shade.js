import { GOLD, INK, SIZE, WHITE } from "./palette.js";

export const PALETTE_GLSL = `
uniform sampler2D palette;
const int INK = ${INK};
const int WHITE = ${WHITE};
const int GOLD = ${GOLD};
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

vec4 tone(int index) {
  return vec4(texelFetch(palette, ivec2(index, 0), 0).rgb, 1.0);
}

bool paleText(int index) {
  return texelFetch(palette, ivec2(index, 0), 0).a > 0.5;
}

int shadeOf(int index) {
  return int(texelFetch(palette, ivec2(index, 1), 0).r * 255.0 + 0.5);
}

float bayer() {
  ivec2 p = ivec2(gl_FragCoord.xy) & 3;
  return (BAYER[p.y * 4 + p.x] + 0.5) / 16.0;
}

float ramp(int index, float band) {
  return max(band, 0.0) * (shadeOf(index) == INK ? 1.0 : 2.0);
}

int lighter(int index, float level) {
  return level >= 4.0 ? shadeOf(index) : index;
}

int shaded(int index, float level) {
  int base = lighter(index, level);
  return bayer() < mod(level, 4.0) * 0.25 ? shadeOf(base) : base;
}
`;

export const TILE_GLSL = `
uniform sampler2D tiles;
uniform float beat;
attribute float aTile;
attribute vec3 aCenter;
vec4 rowA;
vec4 rowB;
float turn;
const vec3 LIGHT = vec3(-0.3, 0.4, 0.866);

void readTile() {
  int id = int(aTile + 0.5);
  rowA = texelFetch(tiles, ivec2(id, 0), 0);
  rowB = texelFetch(tiles, ivec2(id, 1), 0);
  turn = rowA.a <= 0.0 ? 0.0 : rowA.a >= 1.0 ? 1.0 : (floor(rowA.a * 6.0) + 0.5) / 6.0;
}

float baseStyle() {
  return turn < 0.5 ? rowA.r : rowA.g;
}

float patternOf(float style) {
  return floor(style / ${SIZE}.0 + 0.001);
}

float hueOf(float style) {
  return style - patternOf(style) * ${SIZE}.0;
}

vec3 bend(vec3 p, float top) {
  vec3 c = aCenter;
  vec3 east = abs(c.y) > 0.999 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), c));
  vec3 north = cross(c, east);
  float angle = turn * 3.14159265;
  p -= north * dot(p, north) * (1.0 - abs(cos(angle)));
  p += c * top * (rowA.b + sin(angle) * 0.07);
  return p * mix(0.78, 1.0, floor(rowB.b * 4.0 + 0.001) / 4.0);
}

float bandOf(vec3 up) {
  if (rowB.r > 0.5) return 0.0;
  float lit = dot(up, LIGHT);
  return lit > 0.94 ? -1.0 : lit > 0.5 ? 0.0 : lit > 0.2 ? 1.0 : lit > -0.08 ? 2.0 : 3.0;
}

void look(out float fill, out float pattern, out float frame) {
  pattern = patternOf(baseStyle());
  fill = hueOf(baseStyle());
  frame = rowB.a - 1.0;
  if (rowB.r < 0.5) return;
  pattern = 0.0;
  if (rowB.r > 3.5) {
    fill = beat > 0.5 ? ${GOLD}.0 : ${WHITE}.0;
    frame = -1.0;
    return;
  }
  fill = rowB.g > 0.5 ? rowB.g - 1.0 : ${INK}.0;
  frame = ${WHITE}.0;
  if (rowB.r > 1.5 && beat > 0.5) fill = ${WHITE}.0;
}
`;
