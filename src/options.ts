export const options = {
  seconds: { type: "number", label: "Match length (seconds)", min: 60, max: 300, step: 30, default: 150 },
  hints: { type: "toggle", label: "Hints for stuck players", default: true },
} as const;
