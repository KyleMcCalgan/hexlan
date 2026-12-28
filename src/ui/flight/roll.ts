/** Rolls in a row before a seven comes for certain. */
const PATIENCE = 6;

export type Roll = readonly [number, number];

const die = (random: () => number): number => 1 + Math.floor(random() * 6);

/** Two honest dice. After five rolls without a seven the next one is a seven, so that nobody gives up just before it. */
export function roll(random: () => number, before: number): Roll {
  const first = die(random);
  return [first, before >= PATIENCE - 1 ? 7 - first : die(random)];
}
