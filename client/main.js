import { Hud } from "./hud.js";
import { boardOf, readHint, readState, tilesOf } from "./model.js";
import { hueOf, TOMATO, WHITE } from "./palette.js";
import { relay } from "./relay.js";
import { flips, MIN_TILES, takes, trace } from "./rules.js";
import { PlanetScene } from "./scene.js";
import { sound, wake } from "./sound.js";
import { Typing } from "./typing.js";

const REASONS = { short: "Too short", word: "Not a word", used: "Already played", path: "Not on the planet", weak: "Needs a longer word" };
const NOTHING = { path: [], end: 0 };

const hud = new Hud();
const typing = new Typing(document.getElementById("type"), () => wb.language, onType, onEnter);
const canvas = document.getElementById("planet");
const scene = new PlanetScene(canvas, hud.layer, onTap);
const traces = relay((path) => wb.send("trace", { t: path }));
const played = new Set();

let state = readState(null);
let booted = false;
let shown = -1;
let hint = null;
let preview = NOTHING;
let second = 0;

const meSid = () => wb.me?.sid ?? "";
const mySeat = () => state.players.get(meSid()) ?? null;
const mySlot = () => mySeat()?.slot ?? -1;
const nameOf = (sid) => wb.player(sid)?.name || "Someone";
const canClaim = () => state.phase === "play" && !!state.letters && !!mySeat();
const canOpen = () => typeof wb.profile === "function" && !typing.value && !canClaim();

function sidOfSlot(slot) {
  for (const [sid, seat] of state.players) if (seat.slot === slot) return sid;
  return "";
}

function longest(board, text, slot) {
  for (let end = text.length; end > 0; end--) {
    const path = trace(board, text.slice(0, end), slot);
    if (path) return { path, end };
  }
  return NOTHING;
}

function apply(next) {
  const before = state;
  state = next;
  scene.tiles.mine(mySlot());
  if (next.letters && next.planet !== shown) {
    shown = next.planet;
    played.clear();
    scene.tiles.build(next.letters, next.own, next.len);
    typing.clear();
  } else if (next.letters) {
    scene.tiles.owners(next.own, next.len);
  }
  if (booted && next.phase !== before.phase) phaseChanged(next.phase);
  booted = true;
  drawTraces();
  drawScores();
  refresh();
}

function phaseChanged(phase) {
  if (phase === "play") {
    played.clear();
    typing.clear();
    scene.orbit.punch(0.06);
    sound.start();
  }
  if (phase === "done") finale();
}

function finale() {
  let top = null;
  for (const seat of state.players.values()) if (!top || seat.tiles > top.tiles) top = seat;
  if (!top?.tiles) return;
  scene.finale(state.own.flatMap((owner, tile) => (owner === top.slot ? [tile] : [])), hueOf(top.slot));
  sound.end();
}

function drawTraces() {
  const keys = new Set();
  const hues = new Map();
  if (state.letters) {
    for (const [sid, seat] of state.players) {
      if (sid === meSid() || !seat.trace.length) continue;
      const key = `trace:${sid}`;
      keys.add(key);
      scene.links.set(key, seat.trace, hueOf(seat.slot));
      for (const tile of seat.trace) hues.set(tile, hueOf(seat.slot));
    }
  }
  scene.links.keep("trace:", keys);
  scene.tiles.traces(hues);
}

function drawScores() {
  const rows = [...state.players]
    .map(([sid, seat]) => ({ sid, name: nameOf(sid), slot: seat.slot, tiles: seat.tiles, me: sid === meSid() }))
    .sort((a, b) => b.tiles - a.tiles || a.slot - b.slot);
  hud.scores(rows);
}

function refresh() {
  const text = typing.value;
  const board = state.letters ? boardOf(state) : null;
  const slot = mySlot();
  preview = board && text ? longest(board, text, slot) : NOTHING;
  const full = text.length > 0 && preview.end === text.length;
  const strength = preview.path.length;
  const gains = full && canClaim() ? preview.path.filter((tile) => flips(board, tile, slot, strength)) : [];
  const ready = full && canClaim() && strength >= MIN_TILES && !played.has(text) && preview.path.some((tile) => takes(board, tile, strength));
  scene.tiles.highlight(preview.path, new Set(gains));
  scene.tiles.hint(hint && !text && state.phase === "play" ? hint.tile : -1);
  scene.links.set("mine", preview.path, full ? WHITE : TOMATO);
  if (!canOpen()) canvas.classList.remove("over");
  hud.tray(text, preview.end, ready, slot);
  hud.status(statusText(text, full, gains.length, ready));
  if (preview.path.length) scene.focus(preview.path, 2.4);
  if (mySeat() && state.phase !== "done") traces.queue(preview.path);
}

function statusText(text, full, gains, ready) {
  if (!wb.online) return "Host is offline, hang tight";
  if (!state.letters) return "Building the planet...";
  if (state.phase === "done") return "Time's up";
  const seated = !!mySeat();
  if (!text) {
    if (state.phase === "wait") return seated ? "Waiting for the host, type to warm up" : "Waiting for the host to start";
    if (!seated) return "You're watching this one";
    return hint ? `Psst, a ${hint.length}-letter word starts on the blinking tile` : "Type a word you can trace";
  }
  if (!full) return "Can't trace that";
  if (state.phase === "wait") return "That works, claims open at the start";
  if (!seated) return "You're watching this one";
  if (preview.path.length < MIN_TILES) return `${MIN_TILES}+ letters`;
  if (played.has(text)) return "Already played";
  if (gains) return `Enter to take ${gains} tile${gains === 1 ? "" : "s"}`;
  return ready ? "Enter to power up your tiles" : "Needs a longer word";
}

function reject(text) {
  hud.flash(text);
  hud.shake();
  sound.nope();
}

function onType(text, grew) {
  wake();
  refresh();
  if (!grew) return;
  if (preview.end === text.length) sound.key(preview.path.length);
  else sound.stuck();
}

function profileAt(e) {
  return canOpen() ? hud.playerAt(scene.pixelAt(e)) : "";
}

function onTap(e) {
  const sid = profileAt(e);
  if (sid) wb.profile(sid);
  else typing.focus();
}

function onEnter() {
  wake();
  const text = typing.value;
  if (!text || !state.letters) return;
  if (state.phase === "wait") return reject("Not yet, wait for the start");
  if (!canClaim()) return;
  if (preview.end !== text.length) return reject("Can't trace that");
  if (preview.path.length < MIN_TILES) return reject(`${MIN_TILES}+ letters`);
  if (played.has(text)) return reject("Already played");
  if (!preview.path.some((tile) => takes(boardOf(state), tile, preview.path.length))) return reject("Needs a longer word");
  wb.submit(text);
  typing.clear();
  traces.now([]);
}

canvas.addEventListener("pointermove", (e) => canvas.classList.toggle("over", !!profileAt(e)));

wb.setButtons([
  {
    id: "view",
    label: "View",
    icon: "icons/view.svg",
    menu: [
      { id: "spin", label: "Spin by itself", on: true, onClick: (on) => (scene.orbit.spin = on) },
      { id: "close-up", label: "Close up", on: false, onClick: (on) => scene.closeUp(on) },
      { id: "turn", label: "Other side", onClick: () => scene.orbit.turn() },
    ],
  },
]);

wb.event("claim", (data) => {
  const d = data && typeof data === "object" ? data : {};
  const path = tilesOf(d.t);
  if (!Number.isInteger(d.c) || !path.length) return;
  const sid = sidOfSlot(d.c);
  const mine = !!sid && sid === meSid();
  const word = typeof d.w === "string" ? d.w : "";
  played.add(word);
  scene.tiles.ripple(path);
  scene.links.flash(path);
  scene.burst(path, hueOf(d.c), mine ? 8 : 5);
  if (mine || !typing.value) scene.focus(path, mine ? 4 : 2.2, 0.08);
  hud.feed(d.c, sid ? nameOf(sid) : "", word, Number.isInteger(d.n) ? d.n : path.length);
  if (mine) sound.mine();
  else sound.other();
  refresh();
});

wb.event("nope", (data) => {
  const reason = data && typeof data === "object" ? data.r : "";
  reject(Object.hasOwn(REASONS, reason) ? REASONS[reason] : "Nope");
});

wb.on("state", (raw) => apply(readState(raw)));

wb.on("view", (view) => {
  const next = readHint(view);
  const fresh = next && next.tile !== hint?.tile;
  hint = next;
  if (fresh && !typing.value) scene.focus([next.tile], 1.6);
  refresh();
});

wb.on("players", drawScores);

wb.on("host", refresh);

wb.ready.then(() => typing.focus());

function countdown() {
  const left = state.phase === "play" ? Math.max(0, (state.ends - wb.now()) / 1000) : 0;
  const whole = Math.ceil(left);
  if (whole !== second && whole > 0 && whole <= 10) sound.tick();
  second = whole;
  return left;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  hud.clock(state.phase, countdown(), state.phase === "wait" ? wb.options.seconds : state.total);
  hud.draw(now, scene.view, dt);
  scene.frame(dt, typing.value.length > 0);
}
requestAnimationFrame(frame);
