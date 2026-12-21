import { en, type StringKey } from './en';

export type { StringKey } from './en';

/** Looks up a string in the (currently only) English catalogue. `{name}` markers take `params`. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const text = en[key];
  if (params === undefined) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole));
}

/** True when `key` is in the catalogue (for keys built from data such as a reject code). */
export function hasString(key: string): key is StringKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}
