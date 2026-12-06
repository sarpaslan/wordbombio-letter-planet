import { planet } from "../client/planet.js";

export const TILES = planet();

export type Phase = "wait" | "play" | "done";

export type Seat = { c: number; n: number; tr: number[] };

export type PlanetState = {
  phase: Phase;
  planet: number;
  letters: string[];
  own: number[];
  len: number[];
  ends: number;
  total: number;
  players: Record<string, Seat>;
};

const PHASES: readonly unknown[] = ["wait", "play", "done"];

const isPhase = (value: unknown): value is Phase => PHASES.includes(value);
const isWhole = (value: unknown): value is number => Number.isInteger(value);
const isLetter = (value: unknown): value is string => typeof value === "string" && value.length > 0;

function isTiles<T>(value: unknown, item: (v: unknown) => v is T): value is T[] {
  return Array.isArray(value) && value.length === TILES.size && value.every(item);
}

function seatOf(value: unknown): Seat | null {
  if (typeof value !== "object" || value === null) return null;
  const c: unknown = Reflect.get(value, "c");
  const n: unknown = Reflect.get(value, "n");
  return isWhole(c) && isWhole(n) ? { c, n, tr: [] } : null;
}

export function blank(total: number): PlanetState {
  return {
    phase: "wait",
    planet: 0,
    letters: [],
    own: new Array<number>(TILES.size).fill(-1),
    len: new Array<number>(TILES.size).fill(0),
    ends: 0,
    total,
    players: {},
  };
}

export function restore(raw: Record<string, unknown>): PlanetState | null {
  const { phase, planet: id, letters, own, len, ends, total, players } = raw;
  if (!isPhase(phase) || !isWhole(id) || !isWhole(ends) || !isWhole(total)) return null;
  if (!isTiles(letters, isLetter) || !isTiles(own, isWhole) || !isTiles(len, isWhole)) return null;
  if (typeof players !== "object" || players === null) return null;
  const seats: Record<string, Seat> = {};
  for (const [sid, value] of Object.entries(players)) {
    const seat = seatOf(value);
    if (seat) seats[sid] = seat;
  }
  return { phase, planet: id, letters, own, len, ends, total, players: seats };
}
