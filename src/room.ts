import { setTimeout as delay } from "node:timers/promises";
import { WordBombError, type HostedGame, type HostedPlayer, type HostedSubmit } from "@wordbombio/sdk";
import { claim, isPath, MIN_TILES, trace, type Board } from "../client/rules.js";
import { Hints } from "./hints.js";
import type { WordPool } from "./pool.js";
import { layout, type Seed } from "./seed.js";
import { blank, restore, TILES, type PlanetState } from "./state.js";

const MATCH_SECONDS = 150;
const BOARD_WORDS = 36;
const MIN_WORDS = 12;
const RETRY_MS = 3000;
const HOLD_MS = 6000;
const HINT_MS = 1000;
const END_RETRY_MS = 3000;

type Refusal = "short" | "word" | "used" | "path" | "weak";

function field(data: unknown, key: string): unknown {
  return typeof data === "object" && data !== null ? Reflect.get(data, key) : undefined;
}

const pause = (ms: number, signal: AbortSignal) => delay(Math.max(0, ms), undefined, { signal }).catch(() => undefined);

const retryable = (e: unknown) => e instanceof WordBombError && (e.code === "GAME_SERVER_DOWN" || e.code === "RATE_LIMITED");

export class PlanetRoom {
  private readonly state: PlanetState;
  private readonly hints: Hints;
  private readonly used = new Set<string>();
  private readonly best = new Map<string, number>();
  private seeds: Seed[] = [];
  private ready: Promise<void> = Promise.resolve();

  constructor(
    private readonly game: HostedGame,
    private readonly pool: WordPool,
  ) {
    const restored = game.resumed && game.started ? restore(game.state) : null;
    this.state = restored && restored.phase !== "wait" ? restored : blank(MATCH_SECONDS);
    this.hints = new Hints(game);
    game.state = this.state;
    if (this.state.phase === "wait") this.reset();
    game.on("join", ({ player }) => this.seat(player));
    game.on("change", ({ player }) => this.seat(player));
    game.on("leave", ({ player }) => this.unseat(player.sid));
    game.on("start", () => this.started());
    game.on("stop", () => this.reset());
    game.on("input", ({ player, name, data }) => {
      if (name === "trace") this.traced(player.sid, data);
    });
    game.on("submit", (submit) => this.submit(submit));
  }

  private board(): Board {
    return { neighbors: TILES.neighbors, letters: this.state.letters, own: this.state.own, len: this.state.len };
  }

  private seat(player: HostedPlayer): void {
    if (player.spectating) return this.unseat(player.sid);
    if (this.state.players[player.sid]) return;
    this.state.players[player.sid] = { c: this.freeSlot(), n: 0, tr: [] };
  }

  private unseat(sid: string): void {
    const seat = this.state.players[sid];
    if (!seat) return;
    delete this.state.players[sid];
    this.best.delete(sid);
    this.hints.drop(sid);
    this.state.own.forEach((owner, tile) => {
      if (owner !== seat.c) return;
      this.state.own[tile] = -1;
      this.state.len[tile] = 0;
    });
    this.recount();
  }

  private freeSlot(): number {
    const taken = new Set(Object.values(this.state.players).map((seat) => seat.c));
    let slot = 0;
    while (taken.has(slot)) slot++;
    return slot;
  }

  private reset(): void {
    const hold = this.state.phase === "done" ? HOLD_MS : 0;
    this.state.phase = "wait";
    this.state.ends = 0;
    this.clearTraces();
    this.hints.reset();
    this.ready = this.build(this.game.signal, hold);
  }

  private async build(signal: AbortSignal, hold: number): Promise<void> {
    const until = Date.now() + hold;
    while (!signal.aborted) {
      const words = await this.pool.sample(this.game.language, BOARD_WORDS);
      if (signal.aborted) return;
      if (words.length >= MIN_WORDS) {
        await pause(until - Date.now(), signal);
        if (!signal.aborted) this.lay(words);
        return;
      }
      console.error(`[planet] ${this.game.key}: only ${words.length} ${this.game.language} words so far, trying again`);
      await pause(RETRY_MS, signal);
    }
  }

  private lay(words: string[]): void {
    const { letters, seeds } = layout(TILES.neighbors, words);
    this.seeds = seeds;
    this.state.letters = letters;
    this.state.own.fill(-1);
    this.state.len.fill(0);
    this.recount();
    this.state.planet++;
  }

  private async begin(): Promise<void> {
    const signal = this.game.signal;
    await this.ready;
    if (signal.aborted) return;
    this.used.clear();
    this.best.clear();
    this.hints.reset();
    this.state.own.fill(-1);
    this.state.len.fill(0);
    this.recount();
    this.clearTraces();
    this.state.total = MATCH_SECONDS;
    this.state.ends = Math.round(this.game.now() + MATCH_SECONDS * 1000);
    this.state.phase = "play";
    this.run();
  }

  private started(): void {
    if (this.state.phase === "play") this.resume();
    else if (this.state.phase === "done") this.end();
    else void this.begin();
  }

  private resume(): void {
    for (const sid of Object.keys(this.state.players)) if (!this.game.players.has(sid)) this.unseat(sid);
    this.run();
  }

  private run(): void {
    this.game.every(HINT_MS, () => {
      if (this.state.phase === "play") this.hints.tick(this.state, this.board(), this.seeds, this.used);
    });
    this.game.after(Math.max(0, this.state.ends - this.game.now()), () => this.finish());
  }

  private finish(): void {
    if (this.state.phase !== "play") return;
    this.state.phase = "done";
    this.clearTraces();
    this.hints.reset();
    this.end();
  }

  private end(): void {
    const signal = this.game.signal;
    const result = this.result();
    const ending = result.ranking.length ? this.game.end(result) : this.game.abort();
    ending.catch((e: unknown) => {
      console.error(`[planet] ${this.game.key}: could not end the match:`, e instanceof Error ? e.message : e);
      if (!signal.aborted && retryable(e)) this.game.after(END_RETRY_MS, () => this.end());
    });
  }

  private result(): { ranking: string[]; scores: Record<string, number> } {
    const seats = Object.entries(this.state.players)
      .filter(([sid]) => this.game.players.has(sid))
      .sort(([a, x], [b, y]) => y.n - x.n || (this.best.get(b) ?? 0) - (this.best.get(a) ?? 0) || x.c - y.c);
    return { ranking: seats.map(([sid]) => sid), scores: Object.fromEntries(seats.map(([sid, seat]) => [sid, seat.n])) };
  }

  private recount(): void {
    const counts = new Map<number, number>();
    for (const owner of this.state.own) if (owner >= 0) counts.set(owner, (counts.get(owner) ?? 0) + 1);
    for (const seat of Object.values(this.state.players)) seat.n = counts.get(seat.c) ?? 0;
  }

  private clearTraces(): void {
    for (const seat of Object.values(this.state.players)) seat.tr = [];
  }

  private traced(sid: string, data: unknown): void {
    const seat = this.state.players[sid];
    const path = field(data, "t");
    if (!seat || this.state.phase === "done" || !isPath(TILES.neighbors, path)) return;
    seat.tr = path;
  }

  private submit({ player, word, valid, folded }: HostedSubmit): void {
    const seat = this.state.players[player.sid];
    if (this.state.phase !== "play" || !seat) return;
    seat.tr = [];
    if (!valid && !folded) return this.refuse(player.sid, word, "word");
    if (this.used.has(word)) return this.refuse(player.sid, word, "used");
    const board = this.board();
    const path = trace(board, word, seat.c);
    if (!path) return this.refuse(player.sid, word, "path");
    if (path.length < MIN_TILES) return this.refuse(player.sid, word, "short");
    const changed = claim(board, path, seat.c);
    if (!changed.length) return this.refuse(player.sid, word, "weak");
    this.used.add(word);
    this.best.set(player.sid, Math.max(this.best.get(player.sid) ?? 0, path.length));
    this.recount();
    this.hints.claimed(player.sid);
    this.game.emit("claim", { c: seat.c, w: word, t: path, n: changed.length });
  }

  private refuse(sid: string, word: string, reason: Refusal): void {
    this.game.emit("nope", { w: word, r: reason }, { to: sid });
  }
}
