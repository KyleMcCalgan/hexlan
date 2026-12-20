import { en, type StringKey } from './en';

export type { StringKey } from './en';

/** Looks up a string in the (currently only) English catalogue. */
export function t(key: StringKey): string {
  return en[key];
}
