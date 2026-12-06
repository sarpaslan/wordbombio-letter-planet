import { planet } from "./planet.js";

export const TILES = planet();

const PHASES = ["wait", "play", "done"];

const list = (value) => (Array.isArray(value) ? value : []);
const whole = (value, fallback) => (Number.isInteger(value) ? value : fallback);
const object = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});
const perTile = (value, fallback) => {
  const source = list(value);
  return Array.from({ length: TILES.size }, (_, tile) => whole(source[tile], fallback));
};
const isTile = (tile) => Number.isInteger(tile) && tile >= 0 && tile < TILES.size;

export function tilesOf(value) {
  return list(value).filter(isTile);
}

export function readState(raw) {
  const s = object(raw);
  const letters = list(s.letters);
  const players = new Map();
  for (const [sid, seat] of Object.entries(object(s.players))) {
    const p = object(seat);
    players.set(sid, { slot: whole(p.c, 0), tiles: whole(p.n, 0), trace: tilesOf(p.tr) });
  }
  return {
    phase: PHASES.includes(s.phase) ? s.phase : "wait",
    planet: whole(s.planet, 0),
    letters: letters.length === TILES.size && letters.every((l) => typeof l === "string" && l) ? letters : null,
    own: perTile(s.own, -1),
    len: perTile(s.len, 0),
    ends: typeof s.ends === "number" && Number.isFinite(s.ends) ? s.ends : 0,
    total: whole(s.total, 0),
    players,
  };
}

export function readHint(raw) {
  const v = object(raw);
  return isTile(v.h) ? { tile: v.h, length: whole(v.n, 0) } : null;
}

export function boardOf(state) {
  return { neighbors: TILES.neighbors, letters: state.letters, own: state.own, len: state.len };
}
