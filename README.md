# Letter Planet

A word game on a slowly spinning pixel planet covered in 252 letter tiles. Type a word you can trace through touching tiles, hit Enter, and those tiles take your color. Whoever owns the most tiles when time runs out wins.

<img src="docs/planet.webp" width="480" alt="Letter Planet mid-match">

*Mid-match: tiles in each player's color, the last words played on the left and the scores on the right.*

<img src="docs/phone.webp" width="240" alt="Letter Planet on a phone">

*The same game on a phone.*

## Run it

You need Node 22.12 or newer.

1. Make an application at https://wordbomb.io/bots and turn on **Game mode** in its settings.
2. Copy `.env.example` to `.env` and paste the application's key in:

   ```
   WORDBOMB_KEY=wbb_...
   ```

3. Install and start it:

   ```sh
   npm install
   npm start
   ```

4. In Word Bomb, open a room, pick **App** mode and your application in the room settings, and start the game.

## Live reload

```sh
npm run dev
```

Same as `npm start`, but it uploads `client/` again every time you save a file in it, and open rooms reload the game right away. Changes to `server.ts`, `src/`, or the `client/planet.js` and `client/rules.js` the server shares still need a restart.

## Test it

```sh
npm test
```

The tests run `PlanetRoom` on `createTestGame` from `@wordbombio/sdk/testing`, a real game with no network and a clock they move by hand, and its words come from `createTestWords`, so they need no key and connect to nothing. They play a match from start to end and check the scores, the host's match length and hints, words refused as not in the dictionary or already played, players leaving, who gets the win, also after a restart, ending tried again after a timeout but not after a refusal, and a match called off when no planet can be built.

## How it plays

- A game lasts 2:30 unless the host picks another length. Everyone plays at once, no turns.
- A word has to trace through touching tiles without using a tile twice, and be at least 3 tiles long.
- Every tile remembers the length of the word that last claimed it, and your word only takes it if it's longer. Taller tiles were claimed by longer words, so you can see at a glance what's worth going after.
- Each word works once per game, for anyone.
- Stuck for 20 seconds? A tile starts to blink: a hidden word starts there. The host can turn hints off.
- Leave or start spectating and your tiles go blank. When nobody is left playing, the match is called off with no results.
- When time runs out, players are ranked by tiles owned, and the longest word breaks ties. The board stays up for 2.5 seconds while the winner's tiles burst, then Word Bomb's results screen shows the tiles each player painted as their score.
- The application's profile has a leaderboard of matches won. A win counts when the match runs to its end and two signed-in players owned tiles at some point in it, so a rival who leaves early doesn't take it away. When a guest wins, nobody gets the win.
- While you're waiting, watching or done playing, click or tap a player in the scores to open their Word Bomb profile.

Before the host starts, you can type to warm up: paths light up but nothing gets claimed.

## Options

Hosts pick these in the room settings before a match:

| Option | |
|---|---|
| Match length (seconds) | 60 to 300 in steps of 30, 150 by default |
| Hints for stuck players | On by default |

`src/options.ts` declares them and `server.ts` passes them to `bot.mode`. The server reads `game.options` when a match starts and keeps that match's length in the state, and the client shows the coming match's length from `wb.options.seconds` while the room waits, so it changes the moment the host picks another one.

## How the code is laid out

The server owns the whole game. The client draws it and sends what players type.

| | |
|---|---|
| `server.ts` | Connects with the key from `.env` and runs a `PlanetRoom` for every room that picks the app |
| `src/room.ts` | The match: seats, the clock, submits, live traces and the ranking |
| `src/options.ts` | The options hosts pick |
| `src/boards.ts` | The leaderboard on the application's profile |
| `src/state.ts` | The state shape, the game's type, and reading the state back after a restart |
| `src/seed.ts` | Lays real words along tile paths and fills the rest by letter frequency |
| `src/pool.ts` | A shared bank of words per language from `bot.words.pick`, which paces and retries the picks itself |
| `src/hints.ts` | Private hints for players who are stuck |
| `src/random.ts` | Random helpers |
| `src/client.d.ts` | Types for the two client modules the server imports |
| `test/room.test.ts` | Whole matches on the SDK's test game, with no key or connection |
| `client/index.html`, `style.css` | A canvas and one hidden text input, with `main.js` as an ES module |
| `client/planet.js`, `rules.js` | The planet's tiles and neighbors, and tracing and claiming. The server imports these same files |
| `client/main.js` | Wires `wb`, typing, the HUD and the 3D scene together |
| `client/tiles.js` | All tiles and letters in two draw calls, animated from a per-tile data texture |
| `client/links.js`, `fx.js`, `sky.js`, `orbit.js`, `scene.js` | Path stitches, particles, stars and moon, the camera, and the low-res scene and its upscale |
| `client/hud.js`, `typing.js`, `relay.js`, `sound.js` | Clock, scores and feed, keyboard input, the throttled trace sender, and synthesized sound |
| `client/model.js` | Checks the state before anything draws it |
| `client/icons/` | The icon of its View button |
| `client/palette.js`, `font.js`, `sprites.js` | The 14 colors, two bitmap fonts and the sprite art, all kept as data |
| `client/pixels.js`, `glyphs.js`, `shade.js`, `space.js` | The pixel layer the HUD and sky draw into, the letter atlas, shared shader code, and tile positions on the sphere |
| `client/vendor/` | three.js r185, MIT, see `LICENSE.txt` |

A few things worth knowing:

- One rulebook on both sides. The client traces your word on every keystroke to light up the path, and on submit the server runs the exact same `trace()` from `client/rules.js` to decide the claim.
- A word counts once per match, for anyone: the server adds each claim's word to `game.used`, which the SDK empties when a match starts, and refuses a repeat with `nope`. `game.used` lives in memory, so a match picked up after a restart forgets the words played before it.
- Every time a claim beats the match's longest word, its length goes to the match's history page with `game.details`.
- Ownership is two flat arrays in the state that the server changes in place, so a claim goes out as a few index patches, not the whole board.
- As you type, your path goes out as a `trace` input at most every 110 ms, and the server puts it on your seat so everyone else sees it in your color.
- The clock is a deadline on the shared clock: the state carries `ends` from `game.now()`, and the client counts down to it with `wb.now()`. Every wait in the room runs on the game's own timers and clock (`game.after`, `game.every`, `game.now()`): the end of the game, the hints, and the pause before a new planet, so none of them outlives the match or the room.
- The match ends with `game.end({ ranking, scores, holdMs })`, the scores being the tiles each player owns and `holdMs` the time the winner's finale gets before the results cover it, or with `game.abort()` when nobody is left to rank or there aren't 12 words to build a planet from. When the game connection blips (`GAME_SERVER_DOWN`), the server is busy (`RATE_LIMITED`) or no answer comes within 8 seconds (`TIMEOUT`), it tries again a few seconds later; any other error would come back every time, so it doesn't. A retry after an end that did land gets `INVALID`, since no match is running, which ends the loop.
- The winner's win goes to the leaderboard once `game.end` has resolved, so a match that is called off, or stopped while the finale plays, saves nothing. The state's `counts` turns true when a signed-in player claims tiles while another signed-in player owns some, and stays true until the next match starts, so it outlasts a rival who leaves and a restart. `bot.boards.submit` batches and retries by itself and never rejects, and a leaderboard that can't be set up doesn't keep rooms from being hosted.
- `client/hud.js` remembers where it drew each score, and a tap there that isn't a drag calls `wb.profile`. During a match you're playing in, or with letters typed, a tap goes back to typing instead, and on a Word Bomb page without `wb.profile` the scores are only scores.
- The View button sits in Word Bomb's own bar, under the game, and opens a menu. `client/main.js` adds both with one `wb.setButtons` call: the entries with `on` are toggles that flip by themselves and hand `onClick` the new value. They only change the player's own page, so the server never hears about them.
- If the process restarts mid-game, the same board comes back from the last state and the clock keeps its deadline. If it restarts while a game is ending, it finishes ending that game. Hints from before the restart are cleared, since the hidden words lived in memory.

### The look

The planet is drawn into a tiny target, about 180 pixels on its short side, and scaled up by a whole number of screen pixels so it stays crisp at any size. Every pixel is one of 14 palette colors: shading is dithered in the shaders, tile letters come from two bitmap fonts written out in `font.js`, and the HUD and sky are small index buffers laid over the scene in the last pass. Letters the fonts don't have fall back to a system glyph squeezed into the same grid, so any language works. Sound is synthesized with WebAudio and follows Word Bomb's volume setting.

### What goes over the wire

State, seen by everyone:

| Field | |
|---|---|
| `phase` | `wait`, `play` or `done` |
| `planet` | Goes up every time a new board is laid. It's taken from the shared clock, so a restarted process never reuses one an open client already drew |
| `letters` | The 252 tiles, empty until the first board is ready |
| `own` | The seat slot that owns each tile, -1 for nobody |
| `len` | The length of the word that last claimed each tile |
| `ends` | When the game ends, on the shared clock, 0 while waiting |
| `total` | The running game's length in seconds |
| `counts` | Whether this match's win goes to the leaderboard |
| `players` | By session id: `{ c, n, tr }`, the seat slot, tiles owned and live trace |

Each player's view: `{ h, n }` (the hint tile and the hidden word's length) or `{}`.

Events: `claim { c, w, t, n }` goes to everyone, and `nope { w, r }` goes only to the player whose word didn't count.

Inputs: `trace { t }` while typing, and `wb.submit(word)`.

## Troubleshooting

- **The app shows as offline in the room.** The process isn't running or couldn't log in, so check the terminal. If it says `MODE_OFF`, turn on Game mode in the application's settings and leave the process running: it starts hosting on its own. `FORBIDDEN` means the game server refused it: Game mode is off, the application is deleted or banned, or its owner's account can't run applications. It tries again every 5 minutes, and at once when the application's settings change.
- **Key errors.** `INVALID` means `WORDBOMB_KEY` is missing or doesn't look like a key, and `AUTH_FAILED` means the key is wrong or was reset. Copy it again from https://wordbomb.io/bots into `.env` in this folder.
- **Nothing happens when the game starts.** Make sure the room has App mode and your application picked, and that the terminal printed `hosting room ...`.
- **The match is called off right after it starts.** The room had no planet yet, and the terminal says `calling the match off`. A planet needs at least 12 words from Words API picks. When picks keep failing, the match waits for them about 10 seconds before it's called off, and when the language has no more words to pick or the quota is spent, it's called off at once. Start again once the terminal stops saying it's trying again.
- **`QUOTA_SPENT` in the terminal.** The application used today's 10,000 `pick` calls. Rooms keep building planets from the words already picked (up to 480 per language), and in a language with fewer than 12 of them every match is called off until the quota resets at 00:00 UTC.
