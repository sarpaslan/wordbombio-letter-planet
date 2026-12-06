import { randomInt, shuffle } from "./random.js";

const FILL = 0.72;
const STARTS = 60;
const STEPS = 3000;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export type Seed = { word: string; path: number[] };

export type Layout = { letters: string[]; seeds: Seed[] };

type Neighbors = readonly (readonly number[])[];

export function lettersOf(word: string): string[] {
  return Array.from(graphemes.segment(word), (part) => part.segment);
}

function walk(neighbors: Neighbors, letters: readonly string[], parts: readonly string[]): number[] | null {
  const path: number[] = [];
  const used = new Set<number>();
  let steps = 0;

  const step = (tile: number): boolean => {
    const here = letters[tile];
    if (used.has(tile) || (here && here !== parts[path.length]) || ++steps > STEPS) return false;
    used.add(tile);
    path.push(tile);
    if (path.length === parts.length) return true;
    for (const next of shuffle([...neighbors[tile]])) if (step(next)) return true;
    used.delete(tile);
    path.pop();
    return false;
  };

  for (let attempt = 0; attempt < STARTS; attempt++) {
    steps = 0;
    if (step(randomInt(neighbors.length))) return path;
  }
  return null;
}

export function layout(neighbors: Neighbors, words: readonly string[]): Layout {
  const letters = new Array<string>(neighbors.length).fill("");
  const seeds: Seed[] = [];
  let filled = 0;
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    if (filled >= neighbors.length * FILL) break;
    const parts = lettersOf(word);
    const path = walk(neighbors, letters, parts);
    if (!path) continue;
    path.forEach((tile, i) => {
      if (!letters[tile]) filled++;
      letters[tile] = parts[i];
    });
    seeds.push({ word, path });
  }
  const bag = words.flatMap(lettersOf);
  for (let tile = 0; tile < letters.length; tile++) if (!letters[tile]) letters[tile] = bag[randomInt(bag.length)];
  return { letters, seeds };
}
