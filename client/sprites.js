import { BONE, DUSK, INK, TAN, WHITE } from "./palette.js";

export const KEY = { "#": INK, d: DUSK, t: TAN, o: BONE, w: WHITE };

export const MOON = [
  "..#####..",
  ".#wwooo#.",
  "#wooooot#",
  "#ootooot#",
  "#ooooott#",
  "#oooottt#",
  "#ototttt#",
  ".#ttttt#.",
  "..#####..",
];

export const SPECK = ["d"];
export const STAR = ["t"];
export const PLUS = [".t.", "twt", ".t."];
export const GLINT = ["..t..", "..t..", "ttwtt", "..t..", "..t.."];

export const SIGNS = [
  [[[0, 6], [2, 0], [4, 6]], [[1, 4], [3, 4]]],
  [[[0, 0], [0, 6]], [[4, 0], [0, 3], [4, 6]]],
  [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
  [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  [[[0, 0], [2, 6], [4, 0]]],
  [[[0, 0], [1, 6], [2, 2], [3, 6], [4, 0]]],
  [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  [[[0, 0], [4, 0], [0, 6], [4, 6]]],
];

export const ENTER = [
  "......#",
  "..#...#",
  ".##...#",
  "#######",
  ".##....",
  "..#....",
];

export const POINTER = ["#..", "##.", "###", "##.", "#.."];
