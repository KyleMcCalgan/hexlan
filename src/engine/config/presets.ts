import { wholeFog } from '../board/map';
import { applyConfigPatch, type GameConfigPatch } from './patch';
import { defaultGameConfig, type GameConfig } from './game-config';
import { SCENARIOS, type ScenarioId } from '../seas/scenarios';
import { maxVictoryTarget } from './supplies';

/**
 * Lobby presets (docs/03-game-engine/configurable-rules.md). A preset sets every rule, the turn timer too: what its
 * patch does not name is the default. `twoPlayer` holds the owner's rules for two (D-080). Every preset has the friendly
 * robber when two play (D-120).
 */
export const PRESET_IDS = [
  'standard',
  'quick',
  'long',
  'beginner',
  'twoPlayer',
  'busyPorts',
] as const;
export type PresetId = (typeof PRESET_IDS)[number];
type PlayerCount = GameConfig['playerCount'];

const TWO_PLAYER: GameConfigPatch = {
  playerCount: 2,
  victoryTarget: 15,
  discardLimit: 9,
  tradeMode: 'standard',
  turnTimer: true,
  turnSeconds: 30,
  twoPlayer: { neutralSeats: false, bankRate: 4 },
};

function presetPatch(id: PresetId, playerCount: PlayerCount): GameConfigPatch {
  switch (id) {
    case 'standard':
      return { playerCount };
    case 'quick':
      return { playerCount, victoryTarget: 8, startingMode: 'fixedHand' };
    case 'long':
      return { playerCount, victoryTarget: 12 };
    case 'beginner':
      return { playerCount, board: { layout: 'beginner' }, friendlyRobber: true };
    case 'twoPlayer':
      return TWO_PLAYER;
    case 'busyPorts':
      return {
        ...(playerCount === 2 ? TWO_PLAYER : { playerCount }),
        portRates: { generic: 2, specific: 1 },
      };
  }
}

/** The config for a preset, starting from the defaults. Never fails: presets are tested to be valid. */
export function presetConfig(id: PresetId, playerCount: PlayerCount = 4): GameConfig {
  const base = defaultGameConfig();
  const patch = presetPatch(id, playerCount);
  const result = applyConfigPatch(
    base,
    patch.playerCount === 2 ? { ...patch, friendlyRobber: true } : patch,
  );
  return result.ok ? result.config : base;
}

/**
 * The published rules of a scenario for this many players; two play the published rules for two. The turn timer is the
 * only thing taken from the rules before.
 */
export function seasConfig(
  scenario: ScenarioId,
  playerCount: PlayerCount,
  timer: Partial<Pick<GameConfig, 'turnTimer' | 'rollSeconds' | 'turnSeconds'>> = {},
): GameConfig {
  const { turnTimer, rollSeconds, turnSeconds } = timer;
  const base = defaultGameConfig();
  const result = applyConfigPatch(base, {
    playerCount,
    seas: { scenario },
    victoryTarget: SCENARIOS[scenario].victoryTarget,
    ...(playerCount === 2 ? { twoPlayer: { neutralSeats: true, bankRate: 4 } } : {}),
    ...(turnTimer === undefined ? {} : { turnTimer }),
    ...(rollSeconds === undefined ? {} : { rollSeconds }),
    ...(turnSeconds === undefined ? {} : { turnSeconds }),
  });
  return result.ok ? result.config : base;
}

function same(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => same(Reflect.get(a, k), Reflect.get(b, k)));
}

/**
 * A drawn map and the supplies are no part of a preset (D-084): they stay. Only a preset with a board of its own takes
 * the place of a map, and of the supplies that came with it. A map for exploring keeps its fog (D-129).
 */
function keepMap(from: GameConfig, to: GameConfig): GameConfig {
  const { map } = from.board;
  if (map !== undefined && to.board.layout !== 'random') return to;
  const fog = wholeFog(map);
  return {
    ...to,
    board:
      map === undefined
        ? to.board
        : {
            ...to.board,
            layout: 'custom',
            ...(fog === undefined ? {} : { fog }),
            map,
          },
    supplies: from.supplies,
    victoryTarget: Math.min(to.victoryTarget, maxVictoryTarget(from.supplies)),
  };
}

/** These rules replaced with a preset, on the same map. Presets are for the game without expansions. */
export function withPreset(config: GameConfig, id: PresetId): GameConfig {
  return keepMap(config, presetConfig(id, config.playerCount));
}

/** The preset these rules are, for the same number of players; null when the host changed something. */
export function matchingPreset(config: GameConfig): PresetId | null {
  if (config.seas !== undefined) return null;
  return PRESET_IDS.find((id) => same(withPreset(config, id), config)) ?? null;
}

/**
 * The rules after the host picks another number of players. Rules that are still a preset become that preset for the
 * new number, where two players start from `twoPlayer` and more from `standard`. Null when the host has changed a rule:
 * then only the number of players changes.
 */
export function configForPlayers(config: GameConfig, playerCount: PlayerCount): GameConfig | null {
  if (playerCount === config.playerCount) return config;
  if (config.seas !== undefined) {
    const { scenario } = config.seas;
    const published = same(seasConfig(scenario, config.playerCount, config), config);
    return published ? seasConfig(scenario, playerCount, config) : null;
  }
  const id = matchingPreset(config);
  if (id === null) return null;
  const next =
    id === 'standard' || id === 'twoPlayer' ? (playerCount === 2 ? 'twoPlayer' : 'standard') : id;
  return keepMap(config, presetConfig(next, playerCount));
}
