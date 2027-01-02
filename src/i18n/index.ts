import { en, type StringKey } from './en';

export type { StringKey } from './en';
// Only the rulebook uses it, so the bundler keeps it out of the start bundle (checked with `build:web`).
export { helpEn } from './help-en';
export type { HelpKey } from './help-en';
// The same for the badges: their page and the small parts elsewhere are fetched with import().
export { badgesEn, hasBadgeText } from './badges-en';
export type { BadgeKey } from './badges-en';
// And for the page about the app with its release notes.
export { aboutEn } from './about-en';
export type { AboutKey } from './about-en';
// And for the emotes.
export { emotesEn } from './emotes-en';
export type { EmoteKey } from './emotes-en';
// And for the hidden game (D-123).
export { flightEn } from './flight-en';
export type { FlightKey } from './flight-en';
// And for the Seas rules.
export { seasEn } from './seas-en';
export type { SeasKey } from './seas-en';
// And for the pages of the summary after a game.
export { summaryEn } from './summary-en';
export type { SummaryKey } from './summary-en';

/** Fills `{name}` markers; one without a value stays visible. */
export function fill(text: string, params: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole));
}

/** Looks up a string in the (currently only) English catalogue. `{name}` markers take `params`. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const text = en[key];
  return params === undefined ? text : fill(text, params);
}

/** True when `key` is in the catalogue (for keys built from data such as a reject code). */
export function hasString(key: string): key is StringKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}
