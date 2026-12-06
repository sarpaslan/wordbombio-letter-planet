export const MIN_TILES = 3;
export const MAX_TILES = 24;

const STEPS = 60000;
const FLIP_WORTH = 64;

export function takes(board, tile, strength) {
  return board.len[tile] < strength;
}

export function flips(board, tile, slot, strength) {
  return takes(board, tile, strength) && board.own[tile] !== slot;
}

function worth(board, path, slot) {
  let value = 0;
  for (const tile of path) {
    if (flips(board, tile, slot, path.length)) value += FLIP_WORTH;
    else if (takes(board, tile, path.length)) value += 1;
  }
  return value;
}

export function trace(board, word, slot) {
  const { neighbors, letters } = board;
  const used = new Uint8Array(letters.length);
  const path = [];
  let best = null;
  let bestWorth = -1;
  let steps = 0;

  const visit = (tile, at) => {
    const letter = letters[tile];
    if (used[tile] || !letter || !word.startsWith(letter, at) || ++steps > STEPS) return;
    used[tile] = 1;
    path.push(tile);
    const next = at + letter.length;
    if (next === word.length) {
      const value = worth(board, path, slot);
      if (value > bestWorth) {
        best = path.slice();
        bestWorth = value;
      }
    } else if (path.length < MAX_TILES) {
      for (const n of neighbors[tile]) visit(n, next);
    }
    path.pop();
    used[tile] = 0;
  };

  if (word) for (let tile = 0; tile < letters.length; tile++) visit(tile, 0);
  return best;
}

export function isPath(neighbors, path) {
  if (!Array.isArray(path) || path.length > MAX_TILES) return false;
  const seen = new Set();
  for (let i = 0; i < path.length; i++) {
    const tile = path[i];
    if (!Number.isInteger(tile) || tile < 0 || tile >= neighbors.length || seen.has(tile)) return false;
    if (i > 0 && !neighbors[path[i - 1]].includes(tile)) return false;
    seen.add(tile);
  }
  return true;
}

export function claim(board, path, slot) {
  const changed = path.filter((tile) => takes(board, tile, path.length));
  for (const tile of changed) {
    board.own[tile] = slot;
    board.len[tile] = path.length;
  }
  return changed;
}
