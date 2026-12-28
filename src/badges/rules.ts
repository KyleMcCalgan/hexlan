import type { BadgeId, BadgeRule } from './types';

type Bars = BadgeRule['bars'][keyof BadgeRule['bars']];
const both = (...bars: Bars): BadgeRule['bars'] => ({ two: bars, more: bars });

/**
 * What every badge asks for. The bars for two are for the usual 15 points; in a game for three or four each player has
 * about half the turns, but everybody's sevens cost cards. Docs: docs/06-application-features/badges.md, with where the numbers come from.
 */
export const BADGE_RULES: readonly BadgeRule[] = [
  // Sevens rolled in one game.
  {
    id: 'lucky-seven',
    group: 'luck',
    kind: 'game',
    bars: { two: [8, 10, 12, 14], more: [4, 5, 7, 9] },
  },
  // Cards fewer than the places should have brought.
  {
    id: 'dice-owe-me',
    group: 'luck',
    kind: 'game',
    bars: { two: [5, 10, 15, 25], more: [4, 7, 11, 18] },
  },
  // The same, and winning all the same.
  {
    id: 'against-the-odds',
    group: 'luck',
    kind: 'game',
    bars: { two: [3, 6, 10, 15], more: [2, 4, 7, 11] },
  },
  // Cards from one roll.
  {
    id: 'harvest-festival',
    group: 'luck',
    kind: 'game',
    bars: { two: [6, 7, 8, 9], more: [5, 6, 7, 8] },
  },
  // Cards taken with the robber.
  {
    id: 'light-fingers',
    group: 'robber',
    kind: 'game',
    bars: { two: [12, 15, 18, 22], more: [5, 7, 9, 12] },
  },
  // Cards missed because the robber stood there.
  {
    id: 'robbers-favourite',
    group: 'robber',
    kind: 'game',
    bars: { two: [10, 15, 20, 30], more: [5, 8, 12, 18] },
  },
  // Cards given up on sevens. Everybody's sevens count, so more players do not make it fewer.
  {
    id: 'should-have-spent-it',
    group: 'robber',
    kind: 'game',
    bars: both(10, 15, 20, 30),
  },
  // Knights played.
  {
    id: 'at-ease-general',
    group: 'robber',
    kind: 'game',
    bars: { two: [4, 6, 8, 10], more: [3, 4, 5, 7] },
  },
  // Trades with the bank at four for one.
  {
    id: 'four-sheep',
    group: 'trading',
    kind: 'game',
    bars: { two: [5, 8, 12, 16], more: [3, 5, 7, 10] },
  },
  // Turns with a trade with another player.
  {
    id: 'lets-make-a-deal',
    group: 'trading',
    kind: 'game',
    bars: both(2, 4, 6, 9),
  },
  // Own turns on which everybody refused an offer.
  {
    id: 'no-takers',
    group: 'trading',
    kind: 'game',
    bars: { two: [3, 5, 8, null], more: [2, 4, 6, null] },
  },
  // Length of the longest road at the end.
  {
    id: 'long-way-home',
    group: 'building',
    kind: 'game',
    bars: { two: [8, 10, 12, 15], more: [7, 9, 11, 15] },
  },
  // A step, not a number: for two 3 cities, 4, 4 with 3 settlements, 4 with 5; for more 2, 3, 4, 4 with 2.
  { id: 'city-planner', group: 'building', kind: 'game', bars: both(1, 2, 3, 4) },
  // Longest Road or Largest Army taken from somebody.
  { id: 'mine-now', group: 'building', kind: 'game', bars: both(1, 2, 3, 4) },
  // Different maps of one's own that a game was finished on.
  { id: 'island-maker', group: 'building', kind: 'total', bars: both(1, 3, 8, 15) },
  // Wins.
  { id: 'king-of-the-hill', group: 'winning', kind: 'total', bars: both(1, 10, 30, 75) },
  // Wins in a row.
  { id: 'on-a-roll', group: 'winning', kind: 'streak', bars: both(2, 3, 5, 8) },
  // Points from hidden cards of the winner.
  {
    id: 'up-my-sleeve',
    group: 'winning',
    kind: 'game',
    bars: { two: [2, 3, 4, 5], more: [1, 2, 3, 4] },
  },
  // Points behind the leader at half time, and winning.
  { id: 'back-from-the-dead', group: 'winning', kind: 'game', bars: both(1, 2, 3, 4) },
  // Winning within so many turns of one's own: fewer is better.
  {
    id: 'home-before-supper',
    group: 'winning',
    kind: 'game',
    bars: { two: [36, 31, 28, 23], more: [22, 19, 16, 13] },
  },
  // Twice the points of everybody else: times as many.
  { id: 'landslide', group: 'winning', kind: 'game', bars: both(null, null, 2, null) },
  // Points between first and last, for the whole table: fewer is better.
  { id: 'photo-finish', group: 'winning', kind: 'game', bars: both(3, 2, 1, null) },
  // Games lost by a single point.
  { id: 'one-turn-away', group: 'winning', kind: 'total', bars: both(1, 5, 15, 30) },
  // Finished games hosted.
  { id: 'hotspot-hero', group: 'table', kind: 'total', bars: both(1, 10, 30, 75) },
  // Games in a row, with the timer on, without the time running out.
  { id: 'quick-hands', group: 'table', kind: 'streak', bars: both(1, 3, 7, 15) },
  // Finished games with the same people.
  { id: 'old-rivals', group: 'table', kind: 'total', bars: both(5, 25, 75, 150) },
  // Wins against the stronger computer opponent.
  { id: 'outsmarted', group: 'table', kind: 'total', bars: both(1, 5, 15, 40) },
  // A game that nobody can win any more. The game cannot notice that yet (Q-34).
  {
    id: 'nobodys-island',
    group: 'table',
    kind: 'game',
    bars: both(1, null, null, null),
    secret: true,
    unavailable: true,
  },
  // Points in the hidden game.
  {
    id: 'when-sheep-fly',
    group: 'table',
    kind: 'flight',
    bars: both(10, 25, 50, 100),
    secret: true,
  },
];

export const ruleOf = (id: BadgeId): BadgeRule => {
  const rule = BADGE_RULES.find((r) => r.id === id);
  if (rule === undefined) throw new Error(`no rule for ${id}`);
  return rule;
};
