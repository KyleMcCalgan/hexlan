/**
 * The engine's only source of randomness: sfc32 over 4 x 32-bit words, seeded from a string by an
 * xmur3-style hash. Integer arithmetic only. The algorithm and its test vectors are frozen and
 * covered by RULES_VERSION (docs/03-game-engine/engine-overview.md, design rule 2).
 */
export type RngState = [number, number, number, number];

/** Hashes a seed string into the 4 state words. */
export function seedToState(seed: string): RngState {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  const words: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    words.push(h >>> 0);
  }
  const state: RngState = [words[0] ?? 0, words[1] ?? 0, words[2] ?? 0, words[3] ?? 0];
  const r = new Rng(state);
  // Warm up, as sfc32 recommends.
  for (let i = 0; i < 12; i += 1) r.nextU32();
  return r.state();
}

/** A mutable generator used inside one action or generation step; the state is read back at the end. */
export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(state: readonly number[]) {
    this.a = state[0] ?? 0;
    this.b = state[1] ?? 0;
    this.c = state[2] ?? 0;
    this.d = state[3] ?? 0;
  }

  state(): RngState {
    return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0];
  }

  nextU32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** A float in [0, 1) with a fixed scale (2^-32). */
  next(): number {
    return this.nextU32() / 4294967296;
  }

  /** An integer in [0, n). */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  /** One six-sided die. */
  die(): number {
    return 1 + this.int(6);
  }

  /** Fisher-Yates, returning a new array. */
  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = this.int(i + 1);
      const a = out[i] as T;
      out[i] = out[j] as T;
      out[j] = a;
    }
    return out;
  }
}
