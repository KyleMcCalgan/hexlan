import {
  DEFAULT_FIXED_HAND,
  RESOURCES,
  createGame,
  projectFor,
  waysToRoll,
  type GameConfig,
  type GameConfigPatch,
  type GameState,
  type Resource,
  type SeenBoard,
} from '../engine';
import type { BotLevel } from '../bot';
import { computerGameConfig, computerRules } from './computer';
import { DAILY_SHAPES, dailyMap, type DailyShape } from './daily-maps';

/**
 * The daily island (docs/06-application-features/daily-island.md): a short game against the computer that is the same
 * for everybody on one day. Everything about it follows from the date, so no phone has to ask anybody. What a date
 * gives never changes once released: a change is a new edition, from a day that nobody has played yet.
 */
const SHAPES_FROM = '2027-01-01';
/** From here some days lie in fog (D-129). Released before that day, or it has to move. */
export const FOG_FROM = '2027-01-05';
export const DAILY_POINTS = 10;

/** One rule that is different today. */
export const DAILY_TWISTS = {
  smallHand: { discardLimit: 6 },
  poorPorts: { portRates: { generic: 4, specific: 3 } },
  busyPorts: { portRates: { generic: 2, specific: 1 } },
  robberAnywhere: { friendlyRobber: false },
  headStart: { startingMode: 'fixedHand', fixedHand: DEFAULT_FIXED_HAND },
  /** The land comes out of the fog as somebody builds beside it; on a deep day the numbers as well. */
  fog: { board: { fog: { tiles: true } } },
  deepFog: { board: { fog: { tiles: true, numbers: true } } },
  /** Much of one resource and little of another. The rules are the usual ones: the numbers make it so. */
  richPoor: {},
} as const satisfies Record<string, GameConfigPatch>;
export type DailyTwist = keyof typeof DAILY_TWISTS;

export interface DailyPlan {
  /** YYYY-MM-DD, by the calendar of this phone. */
  date: string;
  level: BotLevel;
  /** Null on a day with the usual rules. */
  twist: DailyTwist | null;
  /** Null for the usual island. */
  shape: DailyShape | null;
  /** On a day of `richPoor`: what there is little of. */
  little: Resource | null;
}

export interface Daily extends DailyPlan {
  /** On a day of `richPoor`: what there is much of. */
  much: Resource | null;
  seed: string;
  config: GameConfig;
}

const LEVELS: readonly BotLevel[] = ['relaxed', 'sharp'];

/** A number from a text, evenly spread also for texts that differ in one digit (FNV-1a and a final mix). */
function spread(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

const times = <T>(n: number, ...list: readonly T[]): T[] =>
  Array.from({ length: n }, () => list).flat();
const pick = <T>(text: string, from: readonly T[]): T => from[spread(text) % from.length] as T;

const RULES: readonly DailyTwist[] = [
  'smallHand',
  'poorPorts',
  'busyPorts',
  'robberAnywhere',
  'headStart',
];
/** Of eight days three have the usual rules. The only edition without shapes. */
const FIRST_TWISTS = [...times(3, null), ...RULES];

/** Very small and very big islands are rare: one of them in every deck, in turn. */
const RARE: readonly DailyShape[] = ['tiny', 'big'];
/** The shapes are dealt like a shuffled deck, each once before any comes again. Two of its days have the usual island. */
const DECK: readonly (DailyShape | null)[] = [
  null,
  null,
  ...DAILY_SHAPES.filter((s) => !RARE.includes(s)),
];
/** The usual island nearly always has a rule of its own; another shape is special enough on half of its days. */
const TWISTS = [...RULES, ...times<DailyTwist>(2, 'richPoor')];
const TWISTS_USUAL = [null, ...TWISTS];
const TWISTS_SHAPE = [...times(TWISTS.length, null), ...TWISTS];

/** Of six days with the usual rules, two lie in fog. The smallest and the biggest island stay as they are. */
const FOGS: readonly (DailyTwist | null)[] = [...times(4, null), 'fog', 'deepFog'];

const DAY_MS = 86_400_000;

function shapeFor(date: string): DailyShape | null {
  const day = Math.round((Date.parse(date) - Date.parse(SHAPES_FROM)) / DAY_MS);
  const size = DECK.length + 1;
  const deck = Math.floor(day / size);
  const cards = [...DECK, RARE[deck % RARE.length] ?? null]
    .map((shape, i) => ({ shape, at: spread(`daily2 deck ${String(deck)} ${String(i)}`) }))
    .sort((a, b) => a.at - b.at);
  return cards[day % size]?.shape ?? null;
}

/** What a day brings, without working out its island. */
export function planOf(date: string): DailyPlan {
  const usual = { date, shape: null, little: null };
  if (date < SHAPES_FROM)
    return {
      ...usual,
      level: pick(`daily1 level ${date}`, LEVELS),
      twist: pick(`daily1 twist ${date}`, FIRST_TWISTS),
    };
  const shape = shapeFor(date);
  const rare = shape !== null && RARE.includes(shape);
  const rule = rare
    ? null
    : pick(`daily2 twist ${date}`, shape === null ? TWISTS_USUAL : TWISTS_SHAPE);
  const twist =
    rule === null && !rare && date >= FOG_FROM ? pick(`daily3 fog ${date}`, FOGS) : rule;
  const plan = { ...usual, shape, twist, level: pick(`daily2 level ${date}`, LEVELS) };
  return twist === 'richPoor'
    ? { ...plan, little: pick(`daily2 little ${date}`, RESOURCES) }
    : plan;
}

export function dailyOf(date: string): Daily {
  const plan = planOf(date);
  const config = dailyConfig(plan.twist, plan.shape);
  const seed = `${date < SHAPES_FROM ? 'daily1' : 'daily2'}-${date}`;
  const island = plan.little === null ? { seed, much: null } : uneven(seed, config, plan.little);
  return { ...plan, config, ...island };
}

export function dailyConfig(twist: DailyTwist | null, shape: DailyShape | null): GameConfig {
  const base = { ...computerGameConfig(), victoryTarget: DAILY_POINTS };
  const map = shape === null ? null : dailyMap(shape);
  const rule: GameConfigPatch = twist === null ? {} : DAILY_TWISTS[twist];
  const rules = computerRules(
    map === null ? rule : { ...rule, board: { ...rule.board, map }, supplies: map.supplies },
    base,
  );
  // The twists and shapes are fixed, and a test tries each of them.
  return rules.ok ? rules.config : base;
}

/** The two players, as a day's island is worked out and drawn. */
const dailyGame = (config: GameConfig, seed: string): GameState =>
  createGame(config, seed, [
    { id: 's0', name: 'A', colour: 'c1' },
    { id: 's1', name: 'B', colour: 'c2' },
  ]);
export const dailyBoard = (config: GameConfig, seed: string): GameState['board'] =>
  dailyGame(config, seed).board;
/** The island as it may be shown before the game: on a day with fog it lies in fog. */
export const dailySeen = (config: GameConfig, seed: string): SeenBoard =>
  projectFor(dailyGame(config, seed), 'public').board;

const TERRAIN: Record<Resource, string> = {
  lumber: 'forest',
  wool: 'pasture',
  grain: 'fields',
  brick: 'hills',
  ore: 'mountains',
};

/** In how many of 36 rolls the tiles of a resource give something, each tile counted. */
export function rollsFor(board: GameState['board'], resource: Resource): number {
  return Object.values(board.hexes)
    .filter((h) => h.terrain === TERRAIN[resource])
    .reduce((sum, h) => sum + (h.token === null ? 0 : waysToRoll(h.token)), 0);
}

const SEEDS = 100;

/** Of so many islands the one on which a resource is scarcest beside another one, which there is much of. */
export function uneven(
  seed: string,
  config: GameConfig,
  little: Resource,
): { seed: string; much: Resource } {
  const others = RESOURCES.filter((r) => r !== little);
  let best = { seed, much: others[0] ?? little };
  let most = -1;
  for (let n = 0; n < SEEDS; n += 1) {
    const tried = `${seed}-${String(n)}`;
    const board = dailyBoard(config, tried);
    const few = Math.max(1, rollsFor(board, little));
    for (const much of others) {
      const share = rollsFor(board, much) / few;
      if (share > most) [best, most] = [{ seed: tried, much }, share];
    }
  }
  return best;
}

/**
 * Turns of their own within which a win earns the third star: about what the sharp opponent needs in half of its wins,
 * in simulated games (2026-12-31): for each shape with the usual rules, and how much each rule changes it.
 */
const FAST: Record<DailyShape | 'usual', number> = {
  usual: 28,
  ring: 28,
  long: 29,
  bay: 28,
  hourglass: 29,
  twins: 30,
  star: 34,
  triangle: 27,
  lakes: 29,
  ridge: 29,
  tiny: 37,
  big: 25,
};
const FAST_CHANGE: Record<DailyTwist, number> = {
  smallHand: 7,
  poorPorts: 2,
  busyPorts: -1,
  robberAnywhere: 0,
  headStart: -6,
  richPoor: 1,
  fog: 2,
  deepFog: 6,
};

export const fastWin = ({ twist, shape }: Pick<DailyPlan, 'twist' | 'shape'>): number =>
  FAST[shape ?? 'usual'] + (twist === null ? 0 : FAST_CHANGE[twist]);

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
