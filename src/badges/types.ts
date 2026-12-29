/**
 * The badges (D-111, docs/06-application-features/badges.md). An id is stored on phones and sent to others: once
 * released it never changes and is never used for something else.
 */
export const BADGE_IDS = [
  // Luck
  'lucky-seven',
  'dice-owe-me',
  'against-the-odds',
  'harvest-festival',
  // The robber
  'light-fingers',
  'robbers-favourite',
  'should-have-spent-it',
  'at-ease-general',
  // Trading
  'four-sheep',
  'lets-make-a-deal',
  'no-takers',
  // Building
  'long-way-home',
  'city-planner',
  'mine-now',
  'island-maker',
  // Winning, and nearly winning
  'king-of-the-hill',
  'on-a-roll',
  'up-my-sleeve',
  'back-from-the-dead',
  'home-before-supper',
  'landslide',
  'photo-finish',
  'one-turn-away',
  // Around the table
  'hotspot-hero',
  'quick-hands',
  'old-rivals',
  'outsmarted',
  'nobodys-island',
  'when-sheep-fly',
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

/** 1 Timber, 2 Stone, 3 Gold, 4 Starlight. */
export type Grade = 1 | 2 | 3 | 4;
export const GRADES = [1, 2, 3, 4] as const;

export const BADGE_GROUPS = ['luck', 'robber', 'trading', 'building', 'winning', 'table'] as const;
export type BadgeGroup = (typeof BADGE_GROUPS)[number];

/** Players in a game: the bars of a game for two are not those of a game for three or four. */
export type TableSize = 'two' | 'more';

/** What a badge asks for. */
export interface BadgeRule {
  id: BadgeId;
  group: BadgeGroup;
  /**
   * `game`: one game reaches the bar. `total`: games add up over time. `streak`: games in a row.
   * Only a `game` badge is earned again and again at its grade; the others count on by themselves.
   * `flight`: the best score of the hidden game, no finished game at all (ADR-015).
   */
  kind: 'game' | 'total' | 'streak' | 'flight';
  /** The bar of each grade, Timber first; null where there is no such grade. */
  bars: Readonly<
    Record<TableSize, readonly [number | null, number | null, number | null, number | null]>
  >;
  /** Its name and what it takes are hidden until it is earned. */
  secret?: true;
  /** Nobody can earn it yet; the collection still shows its place. */
  unavailable?: true;
}

/** How far a player is with one badge. */
export interface BadgeState {
  id: BadgeId;
  /** The highest grade reached; null until the first. */
  grade: Grade | null;
  /** How often it was earned at that grade. 0 until the first. */
  count: number;
  /** For every badge but a `game` one, below its top grade: where the player is, and the next bar. */
  progress: { at: number; next: number } | null;
  /** The game that earned the grade shown for the first time. Null for a `flight` badge: no game did. */
  since: { gameId: string; finishedAt: number } | null;
  /** Old Rivals: the others of the group that counts. */
  names?: readonly string[];
}

/** Every badge, in the order of `BADGE_IDS`. */
export type Shelf = readonly BadgeState[];

/** What one game brought. */
export interface Earned {
  id: BadgeId;
  grade: Grade;
  /** The count after this game. */
  count: number;
  /** `new`: the first time ever. `raised`: a better grade than before. `again`: the same grade once more. */
  how: 'new' | 'raised' | 'again';
}
