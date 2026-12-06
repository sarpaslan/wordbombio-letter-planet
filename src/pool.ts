import { setTimeout as delay } from "node:timers/promises";
import type { Words } from "@wordbombio/sdk";
import { shuffle } from "./random.js";

const GAP_MS = 125;
const FIRST = 36;
const GROW = 16;
const MAX = 480;
const EXCLUDE = 400;
const FAILS = 3;
const FAIL_MS = 1500;

type Bank = { words: Set<string>; growing: Promise<void> | null; dry: boolean };

export class WordPool {
  private readonly banks = new Map<string, Bank>();
  private turn: Promise<unknown> = Promise.resolve();

  constructor(private readonly words: Words) {}

  async sample(language: string, count: number): Promise<string[]> {
    const bank = this.bank(language);
    const missing = Math.max(FIRST, count) - bank.words.size;
    if (missing > 0) await this.grow(language, bank, missing);
    else void this.grow(language, bank, GROW);
    return shuffle([...bank.words]).slice(0, count);
  }

  private bank(language: string): Bank {
    let bank = this.banks.get(language);
    if (!bank) {
      bank = { words: new Set(), growing: null, dry: false };
      this.banks.set(language, bank);
    }
    return bank;
  }

  private grow(language: string, bank: Bank, count: number): Promise<void> {
    if (bank.growing) return bank.growing;
    if (bank.dry || bank.words.size >= MAX) return Promise.resolve();
    const growing = this.fetch(language, bank, count).finally(() => {
      bank.growing = null;
    });
    bank.growing = growing;
    return growing;
  }

  private async fetch(language: string, bank: Bank, count: number): Promise<void> {
    let fails = 0;
    for (let got = 0; got < count && fails < FAILS; ) {
      try {
        const exclude = [...bank.words].slice(-EXCLUDE);
        const word = await this.paced(() => this.words.pick({ language, length: [4, 8], common: true, plain: true, exclude }));
        if (!word) {
          bank.dry = true;
          return;
        }
        bank.words.add(word);
        got++;
        fails = 0;
      } catch (e) {
        fails++;
        console.error(`[planet] could not pick a ${language} word`, e);
        await delay(FAIL_MS * fails);
      }
    }
  }

  private paced<T>(job: () => Promise<T>): Promise<T> {
    const run = this.turn.then(job);
    this.turn = run.catch(() => undefined).then(() => delay(GAP_MS));
    return run;
  }
}
