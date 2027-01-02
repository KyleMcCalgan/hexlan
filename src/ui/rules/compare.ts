import type { GameConfig, PresetId } from '@/engine';
import { PRESET_IDS, seasConfig, withPreset } from '@/session';

// What the host has changed in the rules, without React. A map and the supplies belong to the board and not to the
// game style (D-084), so they never count.

export const GROUPS = ['board', 'start', 'time', 'trade', 'robber', 'supplies'] as const;
export type Group = (typeof GROUPS)[number];

/** Every rule a game style sets, by the group it is shown in. The target stands by itself. */
const RULES = {
  victoryTarget: { group: null, of: (c: GameConfig) => c.victoryTarget },
  boardLayout: { group: 'board', of: (c: GameConfig) => c.board.layout },
  terrainApart: { group: 'board', of: (c: GameConfig) => c.board.terrainApart === true },
  // Fog that came with a map belongs to the map.
  fogTiles: {
    group: 'board',
    of: (c: GameConfig) => c.board.fog?.tiles === true,
  },
  fogNumbers: {
    group: 'board',
    of: (c: GameConfig) => c.board.fog?.numbers === true,
  },
  boardBalance: { group: 'board', of: (c: GameConfig) => c.board.balance },
  seatOrder: { group: 'start', of: (c: GameConfig) => c.seatOrderMode },
  startingMode: { group: 'start', of: (c: GameConfig) => c.startingMode },
  // A hand that only one of the two has comes with the starting mode, and the times with the timer.
  fixedHand: {
    group: 'start',
    of: (c: GameConfig, other: GameConfig) =>
      other.fixedHand === undefined || c.fixedHand === undefined ? '' : hand(c.fixedHand),
  },
  turnTimer: { group: 'time', of: (c: GameConfig) => c.turnTimer },
  rollSeconds: {
    group: 'time',
    of: (c: GameConfig, other: GameConfig) => (c.turnTimer && other.turnTimer ? c.rollSeconds : 0),
  },
  turnSeconds: {
    group: 'time',
    of: (c: GameConfig, other: GameConfig) => (c.turnTimer && other.turnTimer ? c.turnSeconds : 0),
  },
  tradeMode: { group: 'trade', of: (c: GameConfig) => c.tradeMode },
  bankRate: {
    group: 'trade',
    of: (c: GameConfig, other: GameConfig) =>
      other.twoPlayer === undefined ? undefined : c.twoPlayer?.bankRate,
  },
  genericPort: { group: 'trade', of: (c: GameConfig) => c.portRates.generic },
  specificPort: { group: 'trade', of: (c: GameConfig) => c.portRates.specific },
  friendlyRobber: { group: 'robber', of: (c: GameConfig) => c.friendlyRobber },
  discardLimit: { group: 'robber', of: (c: GameConfig) => c.discardLimit },
  longestRoadMin: { group: 'robber', of: (c: GameConfig) => c.longestRoadMin },
  largestArmyMin: { group: 'robber', of: (c: GameConfig) => c.largestArmyMin },
} satisfies Record<
  string,
  { group: Group | null; of: (c: GameConfig, other: GameConfig) => unknown }
>;
export type RuleId = keyof typeof RULES;
const RULE_IDS = Object.keys(RULES) as RuleId[];

const hand = (h: NonNullable<GameConfig['fixedHand']>): string =>
  [h.brick, h.lumber, h.wool, h.grain, h.ore].join();

/** What a game style sets, or with Seas the scenario; against the computer (`alone`) without trading between players and without the timer. */
export function normalRules(config: GameConfig, style: PresetId, alone = false): GameConfig {
  const normal =
    config.seas === undefined
      ? withPreset(config, style)
      : seasConfig(config.seas.scenario, config.playerCount, config);
  return alone ? { ...normal, tradeMode: 'bankOnly', turnTimer: false } : normal;
}

/** The rules that differ from a game style. */
export function changedRules(config: GameConfig, style: PresetId, alone = false): RuleId[] {
  const normal = normalRules(config, style, alone);
  return RULE_IDS.filter((id) => RULES[id].of(config, normal) !== RULES[id].of(normal, config));
}

export const inGroup = (rules: readonly RuleId[], group: Group): RuleId[] =>
  rules.filter((id) => RULES[id].group === group);

/** The game style these rules are closest to, for somebody who did not pick it. */
export function nearestStyle(config: GameConfig, alone = false): PresetId {
  // A style for another number of players is not what is being played.
  const possible = PRESET_IDS.filter(
    (id) => withPreset(config, id).playerCount === config.playerCount,
  );
  // With two players their own style comes first when others are as close.
  const order = config.playerCount === 2 ? ['twoPlayer' as const, ...possible] : possible;
  return order.reduce(
    (best, id) =>
      changedRules(config, id, alone).length < changedRules(config, best, alone).length ? id : best,
    order[0] ?? 'standard',
  );
}

/** The game style after another number of players was picked, as `configForPlayers` in the engine does it. */
export function styleForPlayers(style: PresetId, playerCount: number): PresetId {
  if (style !== 'standard' && style !== 'twoPlayer') return style;
  return playerCount === 2 ? 'twoPlayer' : 'standard';
}
