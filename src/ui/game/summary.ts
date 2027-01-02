import type { DevCardType, GameStats, GameView, SeatId, SeatStats } from '@/engine';
import { t } from '@/i18n';
import { waysToRoll } from '@/session';
import { RESOURCE_LIST } from './format';

// What the end screens work out from the totals the host sends (D-073), without React, so it can be tested.

export interface Standing {
  seat: SeatId;
  /** 1 for the winner. Equal points share a place. */
  rank: number;
  total: number;
  /** Victory point cards that nobody else could see until now. */
  hidden: number;
}

/** Everybody's points, the winner first. Works from the view alone, so it is there before the totals are. */
export function standings(view: GameView): Standing[] {
  const list = view.seatOrder.map((seat) => {
    const hidden = view.revealed?.[seat]?.hiddenVpCards ?? 0;
    return { seat, hidden, total: (view.seats[seat]?.publicVp ?? 0) + hidden };
  });
  // Only the player whose turn it is can win, so somebody else may have as many points or more.
  const order = (s: { seat: SeatId; total: number }) => (s.seat === view.winner ? 1000 : s.total);
  return list
    .sort((a, b) => order(b) - order(a))
    .map((s, i, all) => ({
      ...s,
      rank: 1 + all.slice(0, i).filter((x) => order(x) > order(s)).length,
    }));
}

export const sum = (numbers: Iterable<number>): number => {
  let total = 0;
  for (const n of numbers) total += n;
  return total;
};
type Cards = SeatStats['produced'];
export const cardCount = (cards: Cards): number => sum(RESOURCE_LIST.map((r) => cards[r]));

/** Cards from the dice above or below what the same places bring on average. */
export function luckOf(s: SeatStats): number {
  return Math.round((cardCount(s.produced) - s.expected) * 10) / 10;
}

/** With a sign, and one decimal only when it says something. */
export function signed(n: number): string {
  const size = String(Math.abs(n));
  return n === 0 ? '0' : n > 0 ? `+${size}` : `−${size}`;
}

/** Cards missed because of the robber, by type and by who had put it there. */
export function blockedOf(s: SeatStats): {
  total: number;
  cards: Cards;
  by: { seat: SeatId; cards: number }[];
} {
  const cards: Cards = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  const by: { seat: SeatId; cards: number }[] = [];
  for (const [seat, missed] of Object.entries(s.blockedBy)) {
    for (const r of RESOURCE_LIST) cards[r] += missed[r];
    by.push({ seat: seat as SeatId, cards: cardCount(missed) });
  }
  by.sort((a, b) => b.cards - a.cards);
  return { total: cardCount(cards), cards, by };
}

/** Cards taken from this player with the robber. */
export const robbedOf = (s: SeatStats): number =>
  sum(Object.values(s.robbedBy).map((x) => x.seven + x.knight));

/** Cards this player took from the others with the robber. */
export const takenBy = (stats: GameStats, thief: SeatId): number =>
  sum(
    Object.values(stats.seats).map((s) => {
      const x = s.robbedBy[thief];
      return x === undefined ? 0 : x.seven + x.knight;
    }),
  );

export interface DiceRow {
  total: number;
  count: number;
  /** How often it comes on average in this many rolls. */
  expected: number;
}

/** How often each total came, for everybody or for one player. */
export function diceRows(stats: GameStats, seat: SeatId | null): DiceRow[] {
  const from = seat === null ? Object.values(stats.seats) : [stats.seats[seat]];
  return rollRows(Array.from({ length: 11 }, (_, i) => sum(from.map((s) => s?.rolls[i] ?? 0))));
}

/** The same from counts by total (index 0 is a 2), with the average for that many rolls. */
export function rollRows(counts: readonly number[]): DiceRow[] {
  const all = sum(counts);
  return counts.map((count, i) => ({
    total: i + 2,
    count,
    expected: (all * waysToRoll(i + 2)) / 36,
  }));
}

export type CardFate = 'used' | 'never' | 'point';
export const fateOf = (card: { type: DevCardType; played: boolean }): CardFate =>
  card.type === 'victory_point' ? 'point' : card.played ? 'used' : 'never';

/** Equal cards that ended the same way share one picture: used ones first, unused ones last. */
export function boughtBy(
  s: SeatStats | undefined,
): { type: DevCardType; fate: CardFate; n: number }[] {
  const groups = new Map<string, { type: DevCardType; fate: CardFate; n: number }>();
  for (const card of s?.cards ?? []) {
    const fate = fateOf(card);
    const known = groups.get(`${card.type}-${fate}`);
    if (known === undefined) groups.set(`${card.type}-${fate}`, { type: card.type, fate, n: 1 });
    else known.n += 1;
  }
  const order: readonly CardFate[] = ['used', 'point', 'never'];
  return [...groups.values()].sort((a, b) => order.indexOf(a.fate) - order.indexOf(b.fate));
}

export type PointSource = 'settlements' | 'cities' | 'islands' | 'road' | 'army' | 'cards';

/** What a player's points are made of, in points. What gave none is left out. */
export function pointSources(s: SeatStats | undefined): { from: PointSource; points: number }[] {
  if (s === undefined) return [];
  const { settlements, cities, longestRoad, largestArmy, hiddenCards, bonus = 0 } = s.points;
  const all: { from: PointSource; points: number }[] = [
    { from: 'settlements', points: settlements },
    { from: 'cities', points: 2 * cities },
    { from: 'islands', points: bonus },
    { from: 'road', points: longestRoad ? 2 : 0 },
    { from: 'army', points: largestArmy ? 2 : 0 },
    { from: 'cards', points: hiddenCards },
  ];
  return all.filter((x) => x.points > 0);
}

export type HighlightId = 'lucky' | 'robbed' | 'trader' | 'blocked' | 'sevens' | 'builder';
export interface Highlight {
  id: HighlightId;
  seat: SeatId;
  value: number;
}

const HIGHLIGHTS: readonly {
  id: HighlightId;
  least: number;
  value: (s: SeatStats) => number;
}[] = [
  { id: 'lucky', least: 1, value: luckOf },
  { id: 'robbed', least: 2, value: robbedOf },
  { id: 'trader', least: 1, value: (s) => sum(Object.values(s.trades)) + s.bank.trades },
  { id: 'blocked', least: 2, value: (s) => blockedOf(s).total },
  { id: 'sevens', least: 2, value: (s) => s.rolls[5] ?? 0 },
  {
    id: 'builder',
    least: 1,
    value: (s) => s.built.roads + s.built.settlements + s.built.cities,
  },
];

/** A few things worth telling. Something two players share is nobody's, so it is left out. */
export function highlights(stats: GameStats, order: readonly SeatId[], most = 3): Highlight[] {
  const out: Highlight[] = [];
  for (const { id, least, value } of HIGHLIGHTS) {
    const all = order.flatMap((seat) => {
      const s = stats.seats[seat];
      return s === undefined ? [] : [{ id, seat, value: value(s) }];
    });
    all.sort((a, b) => b.value - a.value);
    const [first, second] = all;
    if (first !== undefined && first.value >= least && first.value > (second?.value ?? 0))
      out.push(first);
  }
  return out.slice(0, most);
}

/** One player's points as steps: from this turn on they had this many. */
export function pointSteps(stats: GameStats, seat: SeatId): { turn: number; points: number }[] {
  const steps: { turn: number; points: number }[] = [{ turn: 0, points: 0 }];
  for (const [turn, who, points] of stats.timeline) {
    if (who !== seat) continue;
    const last = steps.at(-1);
    // Several changes in one turn are one step.
    if (last?.turn === turn) last.points = points;
    else steps.push({ turn, points });
  }
  return steps;
}

export function pointsAt(steps: readonly { turn: number; points: number }[], turn: number): number {
  return steps.filter((s) => s.turn <= turn).at(-1)?.points ?? 0;
}

export function durationText(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return t('sum.time.short');
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  return h === 0 ? t('sum.time.min', { min }) : t('sum.time.hours', { h, min });
}
