import { DEFAULT_FIXED_HAND, type GameConfig, type GameConfigPatch } from '../engine';
import type { BotLevel } from '../bot';
import { computerGameConfig, computerRules } from './computer';

/**
 * The daily island (docs/06-application-features/daily-island.md): a short game against the computer that is the same
 * for everybody on one day. Everything about it follows from the date, so no phone has to ask anybody. What a date
 * gives never changes once released: a change is a new `EDITION`, from a day that nobody has played yet.
 */
const EDITION = 'daily1';
export const DAILY_POINTS = 10;

/** One rule that is different today. */
export const DAILY_TWISTS = {
  smallHand: { discardLimit: 6 },
  poorPorts: { portRates: { generic: 4, specific: 3 } },
  busyPorts: { portRates: { generic: 2, specific: 1 } },
  robberAnywhere: { friendlyRobber: false },
  headStart: { startingMode: 'fixedHand', fixedHand: DEFAULT_FIXED_HAND },
} as const satisfies Record<string, GameConfigPatch>;
export type DailyTwist = keyof typeof DAILY_TWISTS;

export interface Daily {
  /** YYYY-MM-DD, by the calendar of this phone. */
  date: string;
  level: BotLevel;
  /** Null on a day with the usual rules. */
  twist: DailyTwist | null;
  seed: string;
  config: GameConfig;
}

/**
 * Turns of their own within which a win earns the third star: what the sharp opponent needs in half of its wins, in
 * 610 simulated games (2026-12-31).
 */
const FAST = {
  none: 28,
  smallHand: 35,
  poorPorts: 30,
  busyPorts: 27,
  robberAnywhere: 28,
  headStart: 22,
};

export const fastWin = (twist: DailyTwist | null): number => FAST[twist ?? 'none'];

const LEVELS: readonly BotLevel[] = ['relaxed', 'sharp'];
const NO_TWIST = 3;

/** A number from a text, evenly spread also for texts that differ in one digit (FNV-1a and a final mix). */
function spread(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

const TWISTS = Object.keys(DAILY_TWISTS) as DailyTwist[];

export const twistOf = (date: string): DailyTwist | null =>
  TWISTS[(spread(`${EDITION} twist ${date}`) % (TWISTS.length + NO_TWIST)) - NO_TWIST] ?? null;

export function dailyOf(date: string): Daily {
  const level = LEVELS[spread(`${EDITION} level ${date}`) % LEVELS.length] ?? 'relaxed';
  const twist = twistOf(date);
  return { date, level, twist, seed: `${EDITION}-${date}`, config: dailyConfig(twist) };
}

export function dailyConfig(twist: DailyTwist | null): GameConfig {
  const base = { ...computerGameConfig(), victoryTarget: DAILY_POINTS };
  const rules = computerRules(twist === null ? {} : DAILY_TWISTS[twist], base);
  // The twists are fixed, and a test tries each of them.
  return rules.ok ? rules.config : base;
}

/** The date on this phone's calendar, `days` later. */
export function dayOf(now: number, days = 0): string {
  const d = new Date(now);
  // Noon: no change of clocks moves it to another day.
  const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/** The day before a date. */
export function dayBefore(date: string): string {
  return dayOf(new Date(`${date}T12:00:00`).getTime(), -1);
}
