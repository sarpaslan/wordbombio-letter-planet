import { WordBombError, type Words } from "@wordbombio/sdk";
import { shuffle } from "./random.js";

const FIRST = 36;
const GROW = 16;
const MAX = 480;

type Bank = { words: Set<string>; growing: Promise<void> | null; dry: boolean };

export class WordPool {
  private readonly banks = new Map<string, Bank>();
  private spentUntil = 0;

  constructor(private readonly words: Words) {}

  async sample(language: string, count: number): Promise<string[]> {
    const bank = this.bank(language);
    const missing = Math.max(FIRST, count) - bank.words.size;
    if (missing > 0) await this.grow(language, bank, missing);
    else void this.grow(language, bank, GROW);
    return shuffle([...bank.words]).slice(0, count);
  }

  stalled(language: string): boolean {
    return Date.now() < this.spentUntil || this.bank(language).dry;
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
    if (bank.dry || bank.words.size >= MAX || Date.now() < this.spentUntil) return Promise.resolve();
    const growing = this.fetch(language, bank, count).finally(() => {
      bank.growing = null;
    });
    bank.growing = growing;
    return growing;
  }

  private async fetch(language: string, bank: Bank, count: number): Promise<void> {
    try {
      for (let got = 0; got < count; got++) {
        const word = await this.words.pick({ language, length: [4, 8], common: true, plain: true, exclude: bank.words });
        if (!word) {
          bank.dry = true;
          return;
        }
        bank.words.add(word);
      }
    } catch (e) {
      console.error(`[planet] could not pick a ${language} word:`, e instanceof Error ? e.message : e);
      if (e instanceof WordBombError && e.code === "QUOTA_SPENT") this.spentUntil = Date.now() + (e.retryAfterMs ?? 0);
    }
  }
}
