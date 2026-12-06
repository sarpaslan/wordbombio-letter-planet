const PHI = (1 + Math.sqrt(5)) / 2;

const CORNERS = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
];

const FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

export const FREQUENCY = 5;

export function planet(frequency = FREQUENCY) {
  const ids = new Map();
  const centers = [];
  const links = [];

  const point = (weights) => {
    const parts = weights.filter(([, w]) => w > 0).sort((a, b) => a[0] - b[0]);
    const key = parts.map(([v, w]) => `${v}:${w}`).join(" ");
    const known = ids.get(key);
    if (known !== undefined) return known;
    let x = 0;
    let y = 0;
    let z = 0;
    for (const [v, w] of parts) {
      x += CORNERS[v][0] * w;
      y += CORNERS[v][1] * w;
      z += CORNERS[v][2] * w;
    }
    const r = Math.hypot(x, y, z);
    const id = links.length;
    centers.push(x / r, y / r, z / r);
    links.push(new Set());
    ids.set(key, id);
    return id;
  };

  const link = (a, b, c) => {
    links[a].add(b).add(c);
    links[b].add(a).add(c);
    links[c].add(a).add(b);
  };

  for (const [a, b, c] of FACES) {
    const at = (i, j) => point([[a, frequency - i - j], [b, i], [c, j]]);
    for (let i = 0; i < frequency; i++) {
      for (let j = 0; j < frequency - i; j++) {
        link(at(i, j), at(i + 1, j), at(i, j + 1));
        if (i + j < frequency - 1) link(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
  }

  return { size: links.length, centers, neighbors: links.map((set) => [...set].sort((p, q) => p - q)) };
}
