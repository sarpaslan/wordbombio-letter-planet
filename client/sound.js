const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const ROOT = 392;

const VOLUME = 0.5;

let audio = null;
let master = null;
let level = wb.volume;

wb.on("volume", (volume) => {
  level = volume;
  if (master) master.gain.setTargetAtTime(VOLUME * level, audio.currentTime, 0.02);
});

export function wake() {
  if (!audio) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    audio = new Context();
    master = audio.createGain();
    master.gain.value = VOLUME * level;
    master.connect(audio.destination);
  }
  if (audio.state === "suspended") audio.resume();
}

function note(step, at, length, type, volume) {
  if (!audio || !level || audio.state !== "running") return;
  const t = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = ROOT * 2 ** (step / 12);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const chord = (steps, gap, length, type, volume) => steps.forEach((step, i) => note(step, i * gap, length, type, volume));

export const sound = {
  key: (length) => note(SCALE[Math.min(Math.max(length - 1, 0), SCALE.length - 1)], 0, 0.1, "triangle", 0.07),
  stuck: () => note(-19, 0, 0.12, "square", 0.03),
  mine: () => chord([0, 4, 7, 12], 0.06, 0.32, "triangle", 0.09),
  other: () => note(-5, 0, 0.24, "sine", 0.05),
  nope: () => chord([-14, -17], 0.08, 0.16, "sawtooth", 0.03),
  tick: () => note(24, 0, 0.05, "square", 0.02),
  start: () => chord([0, 7], 0.1, 0.25, "triangle", 0.07),
  end: () => chord([-5, 2, 7, 11], 0.09, 0.9, "sine", 0.07),
};
