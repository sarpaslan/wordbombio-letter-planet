import assert from "node:assert/strict";
import { test } from "node:test";
import { WordBombError } from "@wordbombio/sdk";
import { createTestGame, createTestWords } from "@wordbombio/sdk/testing";
import { options } from "../src/options.js";
import { WordPool } from "../src/pool.js";
import { PlanetRoom } from "../src/room.js";
import { TILES, type PlanetGame, type PlanetState } from "../src/state.js";

const WORDS = ["PLANET", "ORBIT", "COMET", "METEOR", "GALAXY", "NEBULA", "ROCKET", "SATURN", "CRATER", "LUNAR", "SOLAR", "COSMOS", "ASTRAL", "ECLIPSE", "ZENITH", "QUASAR"];

const FINALE = 2_500;

type Seats = NonNullable<NonNullable<Parameters<typeof createTestGame>[1]>["players"]>;

type Pick = NonNullable<NonNullable<Parameters<typeof createTestWords>[0]>["pick"]>;

const listed: Pick = ({ exclude }) => WORDS.find((word) => !exclude.includes(word)) ?? null;

async function open(values: { seconds?: number; hints?: boolean } = {}, pick: Pick = listed, started = false, saved?: PlanetState, players: Seats = [{ name: "Ann" }, { name: "Bob" }]) {
  const pool = new WordPool(createTestWords({ pick }));
  const wins: string[] = [];
  const t = createTestGame(
    (game: PlanetGame) => {
      if (saved) {
        Object.defineProperty(game, "resumed", { value: true });
        game.state = saved;
      }
      new PlanetRoom(game, pool, (player) => wins.push(player.sid));
    },
    { options: { defs: options, values }, players, started },
  );
  await t.settle();
  return Object.assign(t, { wins });
}

type Game = Awaited<ReturnType<typeof open>>;

function wordOnFreeTiles(t: Game, length: number): string {
  const { own, letters } = t.game.state;
  const free = (tile: number) => own[tile] === -1;
  const start = own.findIndex((_, tile) => free(tile) && TILES.neighbors[tile].every(free));
  const path = [start];
  while (path.length < length) {
    const next = TILES.neighbors[path[path.length - 1]].find((tile) => free(tile) && !path.includes(tile));
    assert.ok(next !== undefined);
    path.push(next);
  }
  return path.map((tile) => letters[tile]).join("");
}

const nopes = (t: Game) => t.events.filter((event) => event.name === "nope");

test("a match plays from start to end and scores the tiles each player painted", async () => {
  const t = await open();
  assert.equal(t.game.state.letters.length, TILES.size);
  t.start();
  assert.equal(t.game.state.phase, "play");
  t.submit("s1", wordOnFreeTiles(t, 4));
  t.submit("s2", wordOnFreeTiles(t, 3));
  assert.deepEqual(nopes(t), []);
  assert.equal(t.game.state.players.s1.n, 4);
  assert.equal(t.game.state.players.s2.n, 3);
  assert.deepEqual(t.game.details, [{ label: "Longest word", value: 4 }]);
  t.advance(149_000);
  await t.settle();
  assert.equal(t.result, null);
  t.advance(1_000);
  await t.settle();
  assert.equal(t.game.state.phase, "done");
  assert.equal(t.result, null);
  t.advance(FINALE);
  await t.settle();
  assert.deepEqual(t.result, { ranking: ["s1", "s2"], scores: { s1: 4, s2: 3 } });
  assert.equal(t.game.state.phase, "wait");
  assert.deepEqual(t.errors, []);
});

test("the match lasts as long as the host picked", async () => {
  const t = await open();
  t.setOptions({ seconds: 60 });
  t.start();
  assert.equal(t.game.state.ends, t.now() + 60_000);
  t.advance(60_000 + FINALE);
  await t.settle();
  assert.deepEqual(t.result, { ranking: ["s1", "s2"], scores: { s1: 0, s2: 0 } });
});

test("a stuck player gets a hint, unless the host turned hints off", async () => {
  const hinted = await open();
  hinted.start();
  hinted.advance(21_000);
  assert.ok(Number.isInteger(hinted.view("s1")?.h));
  const quiet = await open({ hints: false });
  quiet.start();
  quiet.advance(21_000);
  assert.deepEqual(quiet.view("s1"), {});
});

test("a word already played this match is refused", async () => {
  const t = await open();
  t.start();
  const word = wordOnFreeTiles(t, 3);
  t.submit("s1", word);
  t.submit("s2", word);
  assert.deepEqual(nopes(t), [{ name: "nope", data: { w: word, r: "used" }, to: ["s2"] }]);
  assert.equal(t.game.state.players.s2.n, 0);
});

test("a player who leaves loses their tiles and their place in the results", async () => {
  const t = await open();
  t.start();
  t.submit("s1", wordOnFreeTiles(t, 4));
  t.submit("s2", wordOnFreeTiles(t, 3));
  t.leave("s1");
  assert.equal(t.game.state.players.s1, undefined);
  assert.equal(t.game.state.own.filter((owner) => owner !== -1).length, 3);
  t.advance(150_000 + FINALE);
  await t.settle();
  assert.deepEqual(t.result, { ranking: ["s2"], scores: { s2: 3 } });
});

test("the match is called off when the last player leaves", async () => {
  const t = await open();
  t.start();
  t.leave("s1");
  await t.settle();
  assert.equal(t.result, null);
  t.leave("s2");
  await t.settle();
  assert.equal(t.result, "aborted");
  assert.equal(t.game.started, false);
});

test("the winner gets one win when the match has ended, and only if someone else painted tiles too", async () => {
  const t = await open();
  t.start();
  t.submit("s1", wordOnFreeTiles(t, 3));
  t.submit("s2", wordOnFreeTiles(t, 4));
  t.advance(150_000 + FINALE - 1);
  await t.settle();
  assert.deepEqual(t.wins, []);
  t.advance(1);
  await t.settle();
  assert.deepEqual(t.wins, ["s2"]);
  t.advance(10_000);
  await t.settle();
  t.start();
  t.submit("s1", wordOnFreeTiles(t, 3));
  t.advance(150_000 + FINALE);
  await t.settle();
  assert.deepEqual(t.result, { ranking: ["s1", "s2"], scores: { s1: 3, s2: 0 } });
  assert.deepEqual(t.wins, ["s2"]);
});

test("a match stopped before its results counts as nobody's win", async () => {
  const t = await open();
  for (const played of [149_000, 150_000 + FINALE - 1]) {
    t.start();
    t.submit("s1", wordOnFreeTiles(t, 3));
    t.submit("s2", wordOnFreeTiles(t, 4));
    t.advance(played);
    t.stop();
    await t.settle();
    t.advance(10_000);
    await t.settle();
  }
  assert.equal(t.result, null);
  assert.deepEqual(t.wins, []);
});

test("a winner who leaves during the finale hands the win to the next player", async () => {
  const t = await open();
  t.join({ name: "Cid" });
  t.start();
  t.submit("s1", wordOnFreeTiles(t, 5));
  t.submit("s2", wordOnFreeTiles(t, 4));
  t.submit("s3", wordOnFreeTiles(t, 3));
  t.advance(150_000);
  t.leave("s1");
  t.advance(FINALE);
  await t.settle();
  assert.deepEqual(t.wins, ["s2"]);
});

test("a win needs a signed-in rival with tiles, even one who leaves during the finale, and a guest's win goes to nobody", async () => {
  const play = async (guests: string[], lengths: number[], leaver?: string) => {
    const t = await open();
    for (const name of guests) t.join({ name, guest: true });
    t.start();
    lengths.forEach((length, i) => length && t.submit(`s${i + 1}`, wordOnFreeTiles(t, length)));
    t.advance(150_000);
    if (leaver) t.leave(leaver);
    t.advance(FINALE);
    await t.settle();
    return t.wins;
  };
  assert.deepEqual(await play(["Gus"], [4, 0, 3]), []);
  assert.deepEqual(await play(["Gus"], [4, 3, 5]), []);
  assert.deepEqual(await play(["Gus"], [5, 3, 4]), ["s1"]);
  assert.deepEqual(await play([], [4, 3], "s2"), ["s1"]);
});

test("a guest who paints first isn't a rival for the player who paints after them", async () => {
  const t = await open();
  t.join({ name: "Gus", guest: true });
  t.start();
  t.submit("s3", wordOnFreeTiles(t, 3));
  t.submit("s1", wordOnFreeTiles(t, 4));
  assert.equal(t.game.state.players.s1.n, 4);
  assert.equal(t.game.state.counts, false);
  t.advance(150_000 + FINALE);
  await t.settle();
  assert.deepEqual(t.wins, []);
});

test("a rival who leaves early doesn't take the win away, and the next match starts without them", async () => {
  const t = await open();
  t.start();
  t.submit("s2", wordOnFreeTiles(t, 3));
  assert.equal(t.game.state.counts, false);
  t.submit("s1", wordOnFreeTiles(t, 4));
  assert.equal(t.game.state.counts, true);
  t.advance(145_000);
  t.leave("s2");
  t.advance(5_000 + FINALE);
  await t.settle();
  assert.deepEqual(t.result, { ranking: ["s1"], scores: { s1: 4 } });
  assert.deepEqual(t.wins, ["s1"]);
  t.advance(10_000);
  await t.settle();
  t.start();
  assert.equal(t.game.state.counts, false);
  t.submit("s1", wordOnFreeTiles(t, 4));
  t.advance(150_000 + FINALE);
  await t.settle();
  assert.deepEqual(t.wins, ["s1"]);
});

test("a win still counts after the rival leaves and the process restarts, during the match or its finale", async () => {
  for (const played of [100_000, 150_000]) {
    const before = await open();
    before.start();
    before.submit("s2", wordOnFreeTiles(before, 3));
    before.submit("s1", wordOnFreeTiles(before, 4));
    before.leave("s2");
    before.advance(played);
    const after = await open({}, listed, true, structuredClone(before.game.state), [{ name: "Ann" }]);
    assert.equal(after.game.state.counts, true);
    after.advance(150_000 + FINALE);
    await after.settle();
    assert.deepEqual(after.result, { ranking: ["s1"], scores: { s1: 4 } });
    assert.deepEqual(after.wins, ["s1"]);
    assert.deepEqual(after.errors, []);
  }
});

test("a word the dictionary refuses paints nothing", async () => {
  const t = await open();
  t.start();
  const word = wordOnFreeTiles(t, 4);
  t.submit("s1", word, { valid: false });
  assert.deepEqual(nopes(t), [{ name: "nope", data: { w: word, r: "word" }, to: ["s1"] }]);
  assert.equal(t.game.state.players.s1.n, 0);
  assert.ok(t.game.state.own.every((owner) => owner === -1));
});

test("ending the match is tried again after a timeout, but not after a refusal", async (ctx) => {
  ctx.mock.method(console, "error", () => {});
  const slow = await open();
  const end = slow.game.end.bind(slow.game);
  const holds: unknown[] = [];
  slow.game.end = (result) => (holds.push(result.holdMs) === 1 ? Promise.reject(new WordBombError("TIMEOUT", "no answer")) : end(result));
  slow.start();
  slow.advance(150_000);
  await slow.settle();
  assert.equal(slow.result, null);
  slow.advance(3_000);
  await slow.settle();
  assert.deepEqual(holds, [FINALE, 0]);
  assert.deepEqual(slow.result, { ranking: ["s1", "s2"], scores: { s1: 0, s2: 0 } });
  const refused = await open();
  let refusals = 0;
  refused.game.end = () => {
    refusals++;
    return Promise.reject(new WordBombError("INVALID", "bad result"));
  };
  refused.start();
  refused.advance(150_000);
  await refused.settle();
  refused.advance(30_000);
  await refused.settle();
  assert.equal(refusals, 1);
  assert.equal(refused.result, null);
});

test("a match is called off at once when the pick quota is spent or the language runs out of words before a planet is built", async (ctx) => {
  const logged = ctx.mock.method(console, "error", () => {});
  const spent: Pick = () => {
    throw new WordBombError("QUOTA_SPENT", "daily quota spent", 429, 3_600_000);
  };
  const waiting = await open({}, spent);
  assert.equal(waiting.game.state.letters.length, 0);
  waiting.start();
  await waiting.settle();
  assert.equal(waiting.result, "aborted");
  assert.equal(waiting.game.started, false);
  const opened = await open({}, spent, true);
  assert.equal(opened.result, "aborted");
  assert.equal(opened.game.started, false);
  const few = await open({}, ({ exclude }) => WORDS.slice(0, 5).find((word) => !exclude.includes(word)) ?? null);
  few.start();
  await few.settle();
  assert.equal(few.result, "aborted");
  assert.equal(logged.mock.calls.filter((call) => String(call.arguments[0]).includes("calling the match off")).length, 3);
});

test("a match waits a little for words when picks keep failing, then is called off", async (ctx) => {
  ctx.mock.method(console, "error", () => {});
  let busy = true;
  const flaky: Pick = (query) => {
    if (busy) throw new WordBombError("RATE_LIMITED", "busy", 429);
    return listed(query);
  };
  const late = await open({}, flaky);
  late.start();
  await late.settle();
  late.advance(3_000);
  await late.settle();
  assert.equal(late.game.state.phase, "wait");
  busy = false;
  late.advance(3_000);
  await late.settle();
  assert.equal(late.game.state.phase, "play");
  assert.equal(late.result, null);
  busy = true;
  const never = await open({}, flaky);
  never.advance(1_000);
  never.start();
  await never.settle();
  for (let waited = 0; waited < 8_500; waited += 500) {
    never.advance(500);
    await never.settle();
  }
  assert.equal(never.result, null);
  never.advance(500);
  await never.settle();
  assert.equal(never.result, "aborted");
});

test("starting while the planet waits to try again builds it at once, and calls the match off only once", async (ctx) => {
  const logged = ctx.mock.method(console, "error", () => {});
  let busy = true;
  const flaky: Pick = (query) => {
    if (busy) throw new WordBombError("RATE_LIMITED", "busy", 429);
    return listed(query);
  };
  const ready = await open({}, flaky);
  busy = false;
  ready.start();
  await ready.settle();
  assert.equal(ready.game.state.phase, "play");
  const stuck = await open({}, () => {
    throw new WordBombError("QUOTA_SPENT", "daily quota spent", 429, 3_600_000);
  });
  let aborts = 0;
  stuck.game.abort = () => {
    aborts++;
    return new Promise(() => {});
  };
  stuck.start();
  await stuck.settle();
  stuck.advance(30_000);
  await stuck.settle();
  assert.equal(aborts, 1);
  assert.equal(logged.mock.calls.filter((call) => String(call.arguments[0]).includes("calling the match off")).length, 1);
});
