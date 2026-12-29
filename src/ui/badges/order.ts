import type { BadgeGroup, BadgeId, BadgeRule, Earned, Grade } from '@/badges';
import type { ShownBadge } from '@/protocol';
import { A_SECRET, seenByOthers, type SeenId } from './hidden';

/** As many as stand beside a name (MAX_SHOWN_BADGES in src/protocol/badge.ts). */
export const MOST_SHOWN = 3;

/** The parts of the island, from the top down. */
export const GROUPS = [
  'luck',
  'robber',
  'trading',
  'building',
  'winning',
  'table',
] as const satisfies readonly BadgeGroup[];

/** The badges of each part, in the order of the rules. */
export function byGroup(rules: readonly BadgeRule[]): { group: BadgeGroup; rules: BadgeRule[] }[] {
  return GROUPS.map((group) => ({ group, rules: rules.filter((r) => r.group === group) })).filter(
    (g) => g.rules.length > 0,
  );
}

/**
 * How many tiles stand in each row of a group, so that every tile leans on the ones above, as on the board. No row is
 * longer than three: that is what a phone held upright has room for.
 */
export function rowsOf(n: number): number[] {
  if (n <= 0) return [];
  if (n <= 2) return [n];
  if (n === 3) return [2, 1];
  if (n === 4) return [2, 2];
  const rows: number[] = [];
  for (let left = n, long = true; left > 0; long = !long) {
    const row = Math.min(left, long ? 3 : 2);
    rows.push(row);
    left -= row;
  }
  return rows;
}

/** Where a tile stands, in tiles from the left and rows from the top. */
export interface Spot {
  x: number;
  y: number;
}
/** Every second row starts half a tile further in, and a short one stands below the middle of the group. */
export function spotsOf(n: number): { spots: Spot[]; width: number; height: number } {
  const rows = rowsOf(n);
  const width = Math.max(0, ...rows.map((length, y) => length + (y % 2 === 1 ? 0.5 : 0)));
  const spots = rows.flatMap((length, y) => {
    const half = y % 2 === 1 ? 0.5 : 0;
    const start = half + Math.floor((width - half - length) / 2);
    return Array.from({ length }, (_, i) => ({ x: start + i, y }));
  });
  return { spots, width, height: rows.length };
}

/**
 * The picks after a tap on "Show": the badge comes last, and with three there already the oldest makes room. Before
 * the player has picked, the three on show are the hardest, best first: there the easiest of them makes room.
 */
export function withPick(
  picks: readonly BadgeId[] | null,
  shown: readonly BadgeId[],
  id: BadgeId,
): BadgeId[] {
  const now = (picks ?? shown).filter((other) => other !== id);
  const room = MOST_SHOWN - 1;
  return [...(picks === null ? now.slice(0, room) : now.slice(-room)), id];
}

export function withoutPick(
  picks: readonly BadgeId[] | null,
  shown: readonly BadgeId[],
  id: BadgeId,
): BadgeId[] {
  return (picks ?? shown).filter((other) => other !== id);
}

/** Only Timber that was there before: a small line is enough. */
export const isQuiet = (earned: readonly Earned[]): boolean =>
  earned.every((e) => e.how === 'again' && e.grade === 1);

/** Those of this player's own badges, as they are sent, that this app knows. */
export function ownBadges(
  badges: readonly ShownBadge[],
  hasArt: (id: string) => boolean,
): { id: BadgeId; grade: Grade; count: number }[] {
  return badges.flatMap(({ id, grade, count }) =>
    hasArt(id) && (grade === 1 || grade === 2 || grade === 3 || grade === 4)
      ? [{ id: id as BadgeId, grade, count }]
      : [],
  );
}

/** The badges of somebody else that this app knows, and the one place where a secret one is hidden (hidden.ts). */
export const othersBadges = (
  badges: readonly ShownBadge[],
  hasArt: (id: string) => boolean,
): { id: SeenId; grade: Grade; count: number }[] =>
  ownBadges(badges, hasArt).map((badge) => {
    const id = seenByOthers(badge.id);
    return { ...badge, id, count: id === A_SECRET ? 1 : badge.count };
  });
