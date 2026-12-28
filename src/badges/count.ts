import type { BadgeNotes, GameRecord, RecordPlayer, SecretId, Supplies } from '@/engine';
import { BADGE_RULES } from './rules';
import {
  BADGE_IDS,
  GRADES,
  type BadgeId,
  type BadgeRule,
  type BadgeState,
  type Earned,
  type Grade,
  type Shelf,
  type TableSize,
} from './types';

/** Which computer opponent a player is; null for a person. */
export type LevelOf = (playerId: SecretId) => 'relaxed' | 'sharp' | null;

/** The normal supplies. The engine has them too, but only its types may be used here; a test compares the two. */
export const NORMAL_SUPPLIES: Readonly<Supplies> = {
  bank: 19,
  roads: 15,
  settlements: 5,
  cities: 4,
  deck: 25,
};

/** A game played to fewer points than this is over too soon for most badges. */
export const FEWEST_POINTS: Readonly<Record<TableSize, number>> = { two: 15, more: 10 };

/** The badges a game against the computer can earn. */
const WITH_COMPUTER: ReadonlySet<BadgeId> = new Set<BadgeId>([
  'lucky-seven',
  'dice-owe-me',
  'harvest-festival',
  'long-way-home',
  'city-planner',
  'at-ease-general',
  'outsmarted',
]);

/** The badges for being there: whatever the rules of the game were. */
const ANY_RULES: ReadonlySet<BadgeId> = new Set<BadgeId>([
  'island-maker',
  'hotspot-hero',
  'old-rivals',
]);

/** Which of two badges of the same grade says more, hardest to come by first. */
const RAREST_FIRST: readonly BadgeId[] = [
  'nobodys-island',
  'landslide',
  'back-from-the-dead',
  'against-the-odds',
  'on-a-roll',
  'when-sheep-fly',
  'mine-now',
  'up-my-sleeve',
  'home-before-supper',
  'city-planner',
  'long-way-home',
  'at-ease-general',
  'light-fingers',
  'photo-finish',
  'king-of-the-hill',
  'outsmarted',
  'one-turn-away',
  'island-maker',
  'lets-make-a-deal',
  'harvest-festival',
  'lucky-seven',
  'quick-hands',
  'dice-owe-me',
  'robbers-favourite',
  'should-have-spent-it',
  'no-takers',
  'four-sheep',
  'old-rivals',
  'hotspot-hero',
];
const RARITY: ReadonlyMap<BadgeId, number> = new Map(RAREST_FIRST.map((id, i) => [id, i]));

/** The most telling first: the higher grade, then the rarer badge. */
export function noteworthy(
  a: { id: BadgeId; grade: Grade | null },
  b: { id: BadgeId; grade: Grade | null },
): number {
  return (b.grade ?? 0) - (a.grade ?? 0) || (RARITY.get(a.id) ?? 0) - (RARITY.get(b.id) ?? 0);
}

/** A finished game as the badges see it, from one player's side. */
interface Played {
  record: GameRecord;
  notes: BadgeNotes;
  me: RecordPlayer;
  mine: NonNullable<BadgeNotes['seats'][RecordPlayer['seat']]>;
  others: readonly RecordPlayer[];
  won: boolean;
  size: TableSize;
  /** The computer opponents in it. Empty: only people. */
  levels: readonly ('relaxed' | 'sharp')[];
  /** The rules were close enough to the normal ones for every badge. */
  standard: boolean;
}

/** One value out of the rules as they were saved, which can have any shape. */
function inside(value: unknown, ...path: string[]): unknown {
  return path.reduce<unknown>(
    (at, key) => (typeof at === 'object' && at !== null ? Reflect.get(at, key) : undefined),
    value,
  );
}

function isStandard({ rules, players }: GameRecord): boolean {
  const target = inside(rules, 'victoryTarget');
  return (
    typeof target === 'number' &&
    target >= FEWEST_POINTS[players.length === 2 ? 'two' : 'more'] &&
    Object.entries(NORMAL_SUPPLIES).every(([k, amount]) => inside(rules, 'supplies', k) === amount)
  );
}

/** Null when the game counts for no badge of this player. */
function seenBy(record: GameRecord, id: SecretId, levelOf: LevelOf): Played | null {
  const { badges: notes, players } = record;
  const [me, twice] = players.filter((p) => p.playerId === id);
  if (notes === undefined || me === undefined || twice !== undefined) return null;
  const mine = notes.seats[me.seat];
  if (mine === undefined) return null;
  const others = players.filter((p) => p !== me);
  return {
    record,
    notes,
    me,
    mine,
    others,
    won: record.winner === me.seat,
    size: players.length === 2 ? 'two' : 'more',
    levels: others.flatMap((p) => (p.playerId === null ? [] : (levelOf(p.playerId) ?? []))),
    standard: isStandard(record),
  };
}

const oldestFirst = (a: Played, b: Played): number =>
  a.record.finishedAt - b.record.finishedAt || (a.record.gameId < b.record.gameId ? -1 : 1);

function counts(id: BadgeId, g: Played): boolean {
  return (g.levels.length === 0 || WITH_COMPUTER.has(id)) && (g.standard || ANY_RULES.has(id));
}

/** The badges for which a lower number is better. */
const FEWER: ReadonlySet<BadgeId> = new Set<BadgeId>(['home-before-supper', 'photo-finish']);

function gradeAt(rule: BadgeRule, size: TableSize, value: number): Grade | null {
  const bars = rule.bars[size];
  const reached = GRADES.filter((g) => {
    const bar = bars[g - 1] ?? null;
    return bar !== null && (FEWER.has(rule.id) ? value <= bar : value >= bar);
  });
  return reached.at(-1) ?? null;
}

/** City Planner goes by steps: the first of cities and settlements that is not there yet ends them. */
function plannerStep({ me, size }: Played): number {
  const steps: readonly (readonly [cities: number, settlements: number])[] =
    size === 'two'
      ? [
          [3, 0],
          [4, 0],
          [4, 3],
          [4, 5],
        ]
      : [
          [2, 0],
          [3, 0],
          [4, 0],
          [4, 2],
        ];
  return steps.filter(([cities, houses]) => me.cities >= cities && me.settlements >= houses).length;
}

/** What one game is worth for a badge that is earned in one game; null when it was not that kind of game. */
function valueOf(id: BadgeId, g: Played): number | null {
  const { me, mine, others, won } = g;
  switch (id) {
    case 'lucky-seven':
      return me.sevens;
    case 'dice-owe-me':
      return me.expected - me.produced;
    case 'against-the-odds':
      return won ? me.expected - me.produced : null;
    case 'harvest-festival':
      return mine.bestRoll;
    case 'light-fingers':
      return me.stolen;
    case 'robbers-favourite':
      return mine.blocked;
    case 'should-have-spent-it':
      return mine.discarded;
    case 'at-ease-general':
      return me.knights;
    case 'four-sheep':
      return mine.fourForOne;
    case 'lets-make-a-deal':
      return mine.tradeTurns;
    case 'no-takers':
      return mine.refusedTurns;
    case 'long-way-home':
      return me.roadLength;
    case 'city-planner':
      return plannerStep(g);
    case 'mine-now':
      return mine.taken;
    case 'up-my-sleeve':
      return won ? me.hiddenCards : null;
    case 'back-from-the-dead':
      return won
        ? Math.max(...others.map((p) => g.notes.seats[p.seat]?.halfway ?? 0)) - mine.halfway
        : null;
    case 'home-before-supper':
      return won ? mine.ownTurns : null;
    case 'landslide':
      return won ? me.points / Math.max(1, ...others.map((p) => p.points)) : null;
    case 'photo-finish': {
      const points = [me, ...others].map((p) => p.points);
      return Math.max(...points) - Math.min(...points);
    }
    default:
      return null;
  }
}

/** Whether a game goes on, ends or has nothing to do with a run of games. */
function runStep(id: BadgeId, { won, notes, mine }: Played): 'on' | 'ends' | null {
  if (id === 'on-a-roll') return won ? 'on' : 'ends';
  return notes.timed ? (mine.timeouts > 0 ? 'ends' : 'on') : null;
}

type Since = BadgeState['since'];
const sinceOf = ({ record }: Played): Since => ({
  gameId: record.gameId,
  finishedAt: record.finishedAt,
});

/** The grade so far, how often it was reached, and the game that first did. */
interface Best {
  grade: Grade | null;
  count: number;
  since: Since;
}
const NONE: Best = { grade: null, count: 0, since: null };

/** One more time a grade was reached. A better grade starts to count anew. */
function reach(best: Best, grade: Grade | null, g: Played): Best {
  if (grade === null || grade < (best.grade ?? 0)) return best;
  if (grade === best.grade) return { ...best, count: best.count + 1 };
  return { grade, count: 1, since: sinceOf(g) };
}

/** Only the badges of one game have two sets; the others have one set of bars for every number of players. */
const BARS_OF_ALL: TableSize = 'two';

function progressOf(rule: BadgeRule, grade: Grade | null, at: number): BadgeState['progress'] {
  const next = rule.bars[BARS_OF_ALL].slice(grade ?? 0).find((bar) => bar !== null);
  return next === undefined ? null : { at, next };
}

function byGame(rule: BadgeRule, games: readonly Played[]): BadgeState {
  let best = NONE;
  for (const g of games) {
    const value = valueOf(rule.id, g);
    if (value !== null) best = reach(best, gradeAt(rule, g.size, value), g);
  }
  return { id: rule.id, ...best, progress: null };
}

function byStreak(rule: BadgeRule, games: readonly Played[]): BadgeState {
  let best = NONE;
  let run = 0;
  for (const g of games) {
    const step = runStep(rule.id, g);
    if (step === null) continue;
    run = step === 'on' ? run + 1 : 0;
    // A run counts for a grade once, when it gets there.
    if (rule.bars[BARS_OF_ALL].includes(run))
      best = reach(best, gradeAt(rule, BARS_OF_ALL, run), g);
  }
  return { id: rule.id, ...best, progress: progressOf(rule, best.grade, run) };
}

function byTotal(rule: BadgeRule, games: readonly Played[]): BadgeState {
  /** The other people of a game, and how many games with just them. Only Old Rivals has more than one group. */
  const groups = new Map<string, number>();
  const names = new Map<SecretId, string>();
  const maps = new Set<unknown>();
  let total = 0;
  let group = '';
  let grade: Grade | null = null;
  let since: Since = null;

  for (const g of games) {
    let key = '';
    if (rule.id === 'old-rivals') {
      const ids = g.others.flatMap((p) => p.playerId ?? []).sort();
      for (const p of g.others) if (p.playerId !== null) names.set(p.playerId, p.name);
      // Somebody without an id can be anybody.
      if (new Set(ids).size !== g.others.length) continue;
      key = ids.join(' ');
    } else if (rule.id === 'island-maker') {
      const map = inside(g.record.rules, 'board', 'map', 'id');
      if (typeof map !== 'string' || maps.has(map)) continue;
      if (!g.notes.ownMap || g.notes.host !== g.me.seat) continue;
      maps.add(map);
    } else if (!addsUp(rule.id, g)) continue;

    const at = (groups.get(key) ?? 0) + 1;
    groups.set(key, at);
    // Of groups with as many games the one that played last.
    if (at < total) continue;
    total = at;
    group = key;
    const now = gradeAt(rule, BARS_OF_ALL, total);
    if (now !== grade) [grade, since] = [now, sinceOf(g)];
  }

  const bar = grade === null ? null : (rule.bars[BARS_OF_ALL][grade - 1] ?? null);
  return {
    id: rule.id,
    grade,
    count: bar === null ? 0 : 1 + total - bar,
    progress: progressOf(rule, grade, total),
    since,
    ...(rule.id === 'old-rivals' && total > 0
      ? { names: group.split(' ').map((other) => names.get(other) ?? '') }
      : {}),
  };
}

/** The best score of the hidden game: it has a grade, but no game that brought it. */
function byFlight(rule: BadgeRule, best: number): BadgeState {
  const grade = gradeAt(rule, BARS_OF_ALL, best);
  const count = grade === null ? 0 : 1;
  return { id: rule.id, grade, count, progress: progressOf(rule, grade, best), since: null };
}

/** Whether a game is one more for a badge that simply counts games. */
function addsUp(id: BadgeId, { won, me, others, notes, levels, record }: Played): boolean {
  switch (id) {
    case 'king-of-the-hill':
      return won;
    case 'one-turn-away':
      return others.some((p) => p.seat === record.winner && p.points - me.points === 1);
    case 'hotspot-hero':
      return notes.host === me.seat;
    case 'outsmarted':
      return won && levels.includes('sharp');
    default:
      return false;
  }
}

/**
 * Every badge of one player, counted from the finished games. Games from before the badges, which have no notes, and
 * games the player did not take part in count for none. The order of `records` does not matter.
 * `flight` is the best score of the hidden game, the one thing here that is not in a finished game.
 */
export function shelfOf(
  records: readonly GameRecord[],
  me: SecretId,
  levelOf: LevelOf,
  flight = 0,
): Shelf {
  const played = records.flatMap((r) => seenBy(r, me, levelOf) ?? []).sort(oldestFirst);
  const rules = new Map(BADGE_RULES.map((r) => [r.id, r]));
  return BADGE_IDS.map((id): BadgeState => {
    const rule = rules.get(id);
    if (rule === undefined || rule.unavailable) return { id, ...NONE, progress: null };
    if (rule.kind === 'flight') return byFlight(rule, flight);
    const games = played.filter((g) => counts(id, g));
    if (rule.kind === 'game') return byGame(rule, games);
    return rule.kind === 'streak' ? byStreak(rule, games) : byTotal(rule, games);
  });
}

/**
 * What one game brought: the difference it makes to the shelf. New badges and better grades first, then those earned
 * once more. Badges that add up over time show only when they are new or better, or hosting would show every time.
 * The hidden game is no finished game, so its badge is never among them.
 */
export function earnedIn(
  records: readonly GameRecord[],
  gameId: string,
  me: SecretId,
  levelOf: LevelOf,
): Earned[] {
  const without = records.filter((r) => r.gameId !== gameId);
  if (without.length === records.length) return [];
  const before = new Map(shelfOf(without, me, levelOf).map((b) => [b.id, b]));
  const kinds = new Map(BADGE_RULES.map((r) => [r.id, r.kind]));
  return shelfOf(records, me, levelOf)
    .flatMap(({ id, grade, count }): Earned[] => {
      const old = before.get(id);
      if (grade === null || old === undefined) return [];
      if (old.grade === null) return [{ id, grade, count, how: 'new' }];
      if (grade > old.grade) return [{ id, grade, count, how: 'raised' }];
      const again = grade === old.grade && count > old.count && kinds.get(id) === 'game';
      return again ? [{ id, grade, count, how: 'again' }] : [];
    })
    .sort((a, b) => Number(a.how === 'again') - Number(b.how === 'again') || noteworthy(a, b));
}

/** The badges to show for a player who has not picked any. */
export function hardest(shelf: Shelf, n: number): BadgeState[] {
  return shelf
    .filter((b) => b.grade !== null)
    .sort(noteworthy)
    .slice(0, n);
}
