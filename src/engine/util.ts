/** A value that must exist (an internal invariant, not a user error). */
export function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('engine: expected a value');
  return value;
}

/** A copy of an object without one key. */
export function omitKey<T extends object, K extends keyof T>(obj: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key)) as Omit<T, K>;
}
