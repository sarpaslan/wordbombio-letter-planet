import { MAX_TILES } from "./rules.js";

const LETTER = /[\p{L}\p{M}]/u;

export function upper(text, language) {
  try {
    return text.toLocaleUpperCase(language);
  } catch {
    return text.toUpperCase();
  }
}

export class Typing {
  constructor(input, language, onChange, onSubmit) {
    this.input = input;
    this.language = language;
    this.onChange = onChange;
    this.value = "";
    input.addEventListener("input", (e) => this.read(e.isComposing));
    input.addEventListener("compositionend", () => this.read(false));
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Enter") {
        e.preventDefault();
        onSubmit();
      } else if (e.key === "Escape") {
        this.clear();
      }
    });
    window.addEventListener("keydown", (e) => {
      if (document.activeElement !== input && !e.ctrlKey && !e.metaKey && !e.altKey) this.focus();
    });
  }

  read(composing) {
    const raw = this.input.value;
    const clean = Array.from(upper(raw, this.language()))
      .filter((ch) => LETTER.test(ch))
      .slice(0, MAX_TILES)
      .join("");
    if (!composing && clean !== raw) this.input.value = clean;
    if (clean === this.value) return;
    const grew = clean.length > this.value.length;
    this.value = clean;
    this.onChange(clean, grew);
  }

  clear() {
    this.input.value = "";
    this.read(false);
  }

  focus() {
    this.input.focus({ preventScroll: true });
  }
}
