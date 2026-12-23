/** A value that must exist (an internal invariant, not a user error). */
export function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('engine: expected a value');
  return value;
}

/** A copy of an object without one key. */
export function omitKey<T extends object, K extends keyof T>(obj: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key)) as Omit<T, K>;
}

/**
 * Shares `total` out by weight, whole numbers only (largest remainder). Between equal remainders those first in
 * `order` (positions in `weights`) win; without it, the first in the list.
 */
export function apportion(
  total: number,
  weights: readonly number[],
  order: readonly number[] = weights.map((_, i) => i),
): number[] {
  const all = weights.reduce((a, b) => a + b, 0);
  const counts = weights.map((w) => Math.floor((total * w) / all));
  const left = total - counts.reduce((a, b) => a + b, 0);
  const rest = (i: number) => (total * (weights[i] ?? 0)) % all;
  const ranked = [...order].sort((a, b) => rest(b) - rest(a));
  for (const i of ranked.slice(0, left)) counts[i] = (counts[i] ?? 0) + 1;
  return counts;
}
