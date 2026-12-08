import { flips, type Board } from "../client/rules.js";
import { randomInt } from "./random.js";
import type { Seed } from "./seed.js";
import type { PlanetGame, PlanetState } from "./state.js";

const STUCK_MS = 20000;

export class Hints {
  private readonly lastClaim = new Map<string, number>();
  private readonly given = new Map<string, Seed>();
  private since: number;

  constructor(private readonly game: PlanetGame) {
    this.since = game.now();
    for (const sid of game.players.keys()) game.view(sid, {});
  }

  reset(): void {
    for (const sid of [...this.given.keys()]) this.drop(sid);
    this.lastClaim.clear();
    this.since = this.game.now();
  }

  claimed(sid: string): void {
    this.lastClaim.set(sid, this.game.now());
    this.drop(sid);
  }

  drop(sid: string): void {
    if (this.given.delete(sid)) this.show(sid, null);
  }

  tick(state: PlanetState, board: Board, seeds: readonly Seed[], used: ReadonlySet<string>): void {
    const now = this.game.now();
    for (const [sid, seat] of Object.entries(state.players)) {
      const useful = (seed: Seed) => !used.has(seed.word) && seed.path.some((tile) => flips(board, tile, seat.c, seed.path.length));
      const given = this.given.get(sid);
      if (given && !useful(given)) this.drop(sid);
      if (this.given.has(sid) || now - (this.lastClaim.get(sid) ?? this.since) < STUCK_MS) continue;
      const options = seeds.filter(useful);
      if (!options.length) continue;
      const seed = options[randomInt(options.length)];
      this.given.set(sid, seed);
      this.show(sid, seed);
    }
  }

  private show(sid: string, seed: Seed | null): void {
    if (this.game.players.has(sid)) this.game.view(sid, seed ? { h: seed.path[0], n: seed.path.length } : {});
  }
}
