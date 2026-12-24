// The fixed table of dice sequences behind rollsUntil: made once, from its own constant seed, never the game's.

export const SEQUENCES = 108;
/** The longest wait that is looked at; it also stands for "never". */
export const NEVER = 200;
export const STRIDE = (NEVER + 1) * 11;

let table: Uint8Array | null = null;

function generator(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How often number n has come up in the first t rolls of sequence s, at `s * STRIDE + t * 11 + n - 2`. At every roll
 * the sequences together hold each of the 36 dice combinations equally often, shuffled: each sequence on its own stays
 * plain independent dice (no bias), while the average over them varies much less.
 */
export function diceTable(): Uint8Array {
  if (table !== null) return table;
  const made = new Uint8Array(SEQUENCES * STRIDE);
  const random = generator(0x51ce);
  const sums = Uint8Array.from({ length: SEQUENCES }, (_, i) => {
    const combo = i % 36;
    return Math.floor(combo / 6) + (combo % 6);
  });
  for (let t = 1; t <= NEVER; t += 1) {
    for (let i = SEQUENCES - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const held = sums[i] ?? 0;
      sums[i] = sums[j] ?? 0;
      sums[j] = held;
    }
    for (let s = 0; s < SEQUENCES; s += 1) {
      const at = s * STRIDE + t * 11;
      made.copyWithin(at, at - 11, at);
      const n = at + (sums[s] ?? 0);
      made[n] = (made[n] ?? 0) + 1;
    }
  }
  table = made;
  return made;
}
