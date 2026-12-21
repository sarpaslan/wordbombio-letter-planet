import { WordBomb } from "@wordbombio/sdk";
import { boards, WINS } from "./src/boards.js";
import { options } from "./src/options.js";
import { WordPool } from "./src/pool.js";
import { PlanetRoom } from "./src/room.js";
import type { PlanetGame } from "./src/state.js";

const bot = await WordBomb.connect();
const pool = new WordPool(bot.words);

bot.mode({ client: new URL("./client", import.meta.url), watch: process.argv.includes("--watch"), options }, (game: PlanetGame) => {
  console.log(`[planet] hosting room ${game.key}`);
  new PlanetRoom(game, pool, (player) => void bot.boards.submit(WINS, player, 1));
});

bot.on("error", (e) => console.error("[planet]", e));
bot.boards.set(boards).catch((e: unknown) => console.error("[planet] could not set up the leaderboard:", e instanceof Error ? e.message : e));
console.log(`[planet] ${bot.me.name} is hosting Letter Planet`);
