import { fileURLToPath } from "node:url";
import { WordBomb } from "@wordbombio/sdk";
import { WordPool } from "./src/pool.js";
import { PlanetRoom } from "./src/room.js";

const bot = await WordBomb.connect();
const pool = new WordPool(bot.words);

bot.mode({ client: fileURLToPath(new URL("./client", import.meta.url)), watch: process.argv.includes("--watch") }, (game) => {
  console.log(`[planet] hosting room ${game.key}`);
  new PlanetRoom(game, pool);
});

bot.on("error", (e) => console.error("[planet]", e));
console.log(`[planet] ${bot.me.name} is hosting Letter Planet`);
