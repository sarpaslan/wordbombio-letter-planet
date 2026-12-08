import assert from "node:assert/strict";
import { test } from "node:test";
import { createTestGame, createTestWords } from "@wordbombio/sdk/testing";
import { options } from "../src/options.js";
import { WordPool } from "../src/pool.js";
import { PlanetRoom } from "../src/room.js";
import { TILES, type PlanetGame } from "../src/state.js";

const WORDS = ["PLANET", "ORBIT", "COMET", "METEOR", "GALAXY", "NEBULA", "ROCKET", "SATURN", "CRATER", "LUNAR", "SOLAR", "COSMOS", "ASTRAL", "ECLIPSE", "ZENITH", "QUASAR"];

async function open(values: { seconds?: number; hints?: boolean } = {}) {
  const pool = new WordPool(createTestWords({ pick: ({ exclude }) => WORDS.find((word) => !exclude.includes(word)) ?? null }));
  const t = createTestGame(
    (game: PlanetGame) => {
      new PlanetRoom(game, pool);
    },
    { options: { defs: options, values }, players: [{ name: "Ann" }, { name: "Bob" }] },
  );
  await t.settle();
  return t;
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
  t.advance(149_000);
  assert.equal(t.result, null);
  t.advance(1_000);
  assert.deepEqual(t.result, { ranking: ["s1", "s2"], scores: { s1: 4, s2: 3 } });
  assert.equal(t.game.state.phase, "done");
  await t.settle();
  assert.equal(t.game.state.phase, "wait");
  assert.deepEqual(t.errors, []);
});

test("the match lasts as long as the host picked", async () => {
  const t = await open();
  t.setOptions({ seconds: 60 });
  t.start();
  assert.equal(t.game.state.ends, t.now() + 60_000);
  t.advance(60_000);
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
  t.advance(150_000);
  assert.deepEqual(t.result, { ranking: ["s2"], scores: { s2: 3 } });
});

test("the match is called off when the last player leaves", async () => {
  const t = await open();
  t.start();
  t.leave("s1");
  assert.equal(t.result, null);
  t.leave("s2");
  assert.equal(t.result, "aborted");
  await t.settle();
  assert.equal(t.game.started, false);
});
