import type { GameStats, Resource, SeatId, SeatStats } from '@/engine';
import { RESOURCE_LIST } from './format';

// The sums behind the pages Trading and Best moments (D-115), without React. Apart from summary.ts, which the winner
// screen needs too, so that they are fetched with the summary.

/** How often each two players traded, every pair once, in the order of play. */
export function tradePairs(
  stats: GameStats,
  order: readonly SeatId[],
): { a: SeatId; b: SeatId; n: number }[] {
  return order.flatMap((a, i) =>
    order.slice(i + 1).map((b) => ({ a, b, n: stats.seats[a]?.trades[b] ?? 0 })),
  );
}

/** Cards given to the bank for each one received, one decimal. Null when there was no trade. */
export function bankPrice(s: SeatStats): number | null {
  const { given, taken } = s.bank;
  return taken === 0 ? null : Math.round((given / taken) * 10) / 10;
}

/** The highest number and everybody who reached it. Null when nobody has any. */
export function most(
  stats: GameStats,
  order: readonly SeatId[],
  value: (s: SeatStats) => number,
): { n: number; seats: SeatId[] } | null {
  const all = order.flatMap((seat) => {
    const s = stats.seats[seat];
    return s === undefined ? [] : [{ seat, n: value(s) }];
  });
  const n = Math.max(0, ...all.map((x) => x.n));
  return n === 0 ? null : { n, seats: all.filter((x) => x.n === n).map((x) => x.seat) };
}

/** The roll that brought one player the most cards; of equal ones the first. */
export function bestRollOf(
  stats: GameStats,
  order: readonly SeatId[],
): { cards: number; total: number; turn: number; seats: SeatId[] } | null {
  const all = order.flatMap((seat) => {
    const roll = stats.seats[seat]?.bestRoll ?? null;
    return roll === null ? [] : [{ seat, ...roll }];
  });
  const [first] = [...all].sort((x, y) => y.cards - x.cards || x.turn - y.turn);
  if (first === undefined) return null;
  const { cards, total, turn } = first;
  const same = all.filter((x) => x.cards === cards && x.turn === turn);
  return { cards, total, turn, seats: same.map((x) => x.seat) };
}

/**
 * The biggest lead, and how often the lead went to somebody else. It looks at the points as each turn left them: within
 * a turn an award moves from one player to the other in two steps. Who is level with another player does not lead.
 */
export function leadOf(
  stats: GameStats,
  order: readonly SeatId[],
): { by: number; seat: SeatId; turn: number; changes: number } | null {
  const points = new Map<SeatId, number>(order.map((seat) => [seat, 0]));
  let biggest: { by: number; seat: SeatId; turn: number } | null = null;
  let leader: SeatId | null = null;
  let changes = 0;
  stats.timeline.forEach(([turn, seat, n], i) => {
    points.set(seat, n);
    if (stats.timeline[i + 1]?.[0] === turn) return;
    const [first, second] = [...points].sort((x, y) => y[1] - x[1]);
    if (first === undefined || second === undefined || first[1] === second[1]) return;
    const by = first[1] - second[1];
    if (leader !== null && leader !== first[0]) changes += 1;
    leader = first[0];
    if (biggest === null || by > biggest.by) biggest = { by, seat: first[0], turn };
  });
  // TypeScript does not follow what a callback assigns.
  const found = biggest as { by: number; seat: SeatId; turn: number } | null;
  return found === null ? null : { ...found, changes };
}

/** Cards from Monopoly and Year of Plenty together. */
export const takenWithCards = (s: SeatStats): number => s.monopoly.gained + s.plenty;

/** What the bank could not pay, the most often first. */
export function shortagesOf(stats: GameStats): { resource: Resource; n: number }[] {
  return RESOURCE_LIST.map((resource) => ({ resource, n: stats.shortages[resource] ?? 0 }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n);
}
