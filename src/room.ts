import { WordBombError, type HostedPlayer, type HostedSubmit } from "@wordbombio/sdk";
import { claim, isPath, MIN_TILES, trace, type Board } from "../client/rules.js";
import { Hints } from "./hints.js";
import type { WordPool } from "./pool.js";
import { layout, type Seed } from "./seed.js";
import { blank, restore, TILES, type PlanetGame, type PlanetState } from "./state.js";

const BOARD_WORDS = 36;
const MIN_WORDS = 12;
const RETRY_MS = 3000;
const HOLD_MS = 6000;
const FINALE_MS = 2500;
const HINT_MS = 1000;
const END_RETRY_MS = 3000;
const START_TRIES = 4;

type Refusal = "short" | "word" | "used" | "path" | "weak";

type Result = { ranking: string[]; scores: Record<string, number> };

function field(data: unknown, key: string): unknown {
  return typeof data === "object" && data !== null ? Reflect.get(data, key) : undefined;
}

const PASSING = new Set(["GAME_SERVER_DOWN", "RATE_LIMITED", "TIMEOUT"]);

export class PlanetRoom {
  private readonly state: PlanetState;
  private readonly hints: Hints;
  private readonly best = new Map<string, number>();
  private longest = 0;
  private seeds: Seed[] = [];
  private ready = false;
  private again: (() => void) | null = null;
  private misses = 0;

  constructor(
    private readonly game: PlanetGame,
    private readonly pool: WordPool,
    private readonly won: (player: HostedPlayer) => void,
  ) {
    const restored = game.resumed && game.started ? restore(game.state) : null;
    this.state = restored && restored.phase !== "wait" ? restored : blank();
    this.hints = new Hints(game);
    game.state = this.state;
    this.longest = Math.max(...this.state.len);
    if (this.state.phase === "wait") this.reset();
    else if (this.state.phase === "done") this.end();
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
    if (!Object.keys(this.state.players).length) this.finish();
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
    this.ready = false;
    this.again = null;
    this.misses = 0;
    this.clearTraces();
    this.hints.reset();
    void this.build(this.game.signal, this.game.now() + hold);
  }

  private async build(signal: AbortSignal, at: number): Promise<void> {
    const language = this.game.language;
    const words = await this.pool.sample(language, BOARD_WORDS);
    if (signal.aborted) return;
    if (words.length >= MIN_WORDS) {
      if (this.game.now() < at) this.game.after(at - this.game.now(), () => this.lay(words));
      else this.lay(words);
    } else if (this.game.started && (this.pool.stalled(language) || ++this.misses >= START_TRIES)) {
      this.callOff();
    } else {
      console.error(`[planet] ${this.game.key}: only ${words.length} ${language} words so far, trying again`);
      const cancel = this.game.after(RETRY_MS, () => this.again?.());
      this.again = () => {
        cancel();
        this.again = null;
        void this.build(signal, at);
      };
    }
  }

  private lay(words: string[]): void {
    const { letters, seeds } = layout(TILES.neighbors, words);
    this.seeds = seeds;
    this.state.letters = letters;
    this.state.own.fill(-1);
    this.state.len.fill(0);
    this.recount();
    this.state.planet = Math.max(this.state.planet + 1, Math.round(this.game.now()));
    this.ready = true;
    if (this.game.started) this.begin();
  }

  private begin(): void {
    this.best.clear();
    this.longest = 0;
    this.hints.reset();
    this.clearTraces();
    this.state.total = this.game.options.seconds;
    this.state.ends = Math.round(this.game.now() + this.state.total * 1000);
    this.state.counts = false;
    this.state.phase = "play";
    this.run();
  }

  private started(): void {
    if (this.state.phase === "play") this.resume();
    else if (this.ready) this.begin();
    else this.again?.();
  }

  private resume(): void {
    for (const sid of Object.keys(this.state.players)) if (!this.game.players.has(sid)) this.unseat(sid);
    this.run();
  }

  private run(): void {
    if (this.game.options.hints) {
      this.game.every(HINT_MS, () => {
        if (this.state.phase === "play") this.hints.tick(this.state, this.board(), this.seeds, this.game.used);
      });
    }
    this.game.after(Math.max(0, this.state.ends - this.game.now()), () => this.finish());
  }

  private finish(): void {
    if (this.state.phase !== "play") return;
    this.state.phase = "done";
    this.clearTraces();
    this.hints.reset();
    this.end();
  }

  private callOff(): void {
    console.error(`[planet] ${this.game.key}: not enough ${this.game.language} words for a planet, calling the match off`);
    this.close(() => this.game.abort());
  }

  private end(): void {
    const { counts } = this.state;
    let holdMs = FINALE_MS;
    this.close(async () => {
      const result = { ...this.result(), holdMs };
      holdMs = 0;
      if (!result.ranking.length) return this.game.abort();
      await this.game.end(result);
      if (counts) this.reward(result);
    });
  }

  private reward({ ranking, scores }: Result): void {
    const winner = this.game.players.get(ranking.find((sid) => scores[sid] > 0 && this.state.players[sid]) ?? "");
    if (winner && !winner.guest) this.won(winner);
  }

  private hasRival(player: HostedPlayer): boolean {
    if (player.guest) return false;
    return Object.entries(this.state.players).some(([sid, seat]) => sid !== player.sid && seat.n > 0 && this.game.players.get(sid)?.guest === false);
  }

  private close(ending: () => Promise<void>): void {
    const signal = this.game.signal;
    ending().catch((e: unknown) => {
      if (signal.aborted) return;
      console.error(`[planet] ${this.game.key}: could not end the match:`, e instanceof Error ? e.message : e);
      if (e instanceof WordBombError && PASSING.has(e.code)) this.game.after(END_RETRY_MS, () => this.close(ending));
    });
  }

  private result(): Result {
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
    if (this.game.used.has(word)) return this.refuse(player.sid, word, "used");
    const board = this.board();
    const path = trace(board, word, seat.c);
    if (!path) return this.refuse(player.sid, word, "path");
    if (path.length < MIN_TILES) return this.refuse(player.sid, word, "short");
    const changed = claim(board, path, seat.c);
    if (!changed.length) return this.refuse(player.sid, word, "weak");
    this.game.used.add(word);
    this.best.set(player.sid, Math.max(this.best.get(player.sid) ?? 0, path.length));
    if (path.length > this.longest) {
      this.longest = path.length;
      this.game.details = [{ label: "Longest word", value: path.length }];
    }
    if (this.hasRival(player)) this.state.counts = true;
    this.recount();
    this.hints.claimed(player.sid);
    this.game.emit("claim", { c: seat.c, w: word, t: path, n: changed.length });
  }

  private refuse(sid: string, word: string, reason: Refusal): void {
    this.game.emit("nope", { w: word, r: reason }, { to: sid });
  }
}
