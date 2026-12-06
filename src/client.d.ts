declare module "*/client/planet.js" {
  export interface Topology {
    size: number;
    centers: number[];
    neighbors: number[][];
  }
  export const FREQUENCY: number;
  export function planet(frequency?: number): Topology;
}

declare module "*/client/rules.js" {
  export interface Board {
    neighbors: readonly (readonly number[])[];
    letters: readonly string[];
    own: number[];
    len: number[];
  }
  export const MIN_TILES: number;
  export const MAX_TILES: number;
  export function takes(board: Board, tile: number, strength: number): boolean;
  export function flips(board: Board, tile: number, slot: number, strength: number): boolean;
  export function trace(board: Board, word: string, slot: number): number[] | null;
  export function isPath(neighbors: readonly (readonly number[])[], path: unknown): path is number[];
  export function claim(board: Board, path: readonly number[], slot: number): number[];
}
