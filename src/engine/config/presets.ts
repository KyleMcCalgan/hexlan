import { applyConfigPatch, type GameConfigPatch } from './patch';
import { defaultGameConfig, type GameConfig } from './game-config';

/**
 * Lobby presets (docs/03-game-engine/configurable-rules.md). Each is a patch over the defaults.
 * `twoPlayer` is the Q-05 working default: options A (bank-only trading, at 4:1 since D-074) and C (target 8);
 * 2-player is experimental until the simulation and a playtest choose the final set.
 */
export const PRESET_IDS = ['standard', 'quick', 'long', 'beginner', 'twoPlayer'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

const PRESET_PATCHES: Record<PresetId, GameConfigPatch> = {
  standard: {},
  quick: { victoryTarget: 8, startingMode: 'fixedHand' },
  long: { victoryTarget: 12 },
  beginner: { board: { layout: 'beginner' }, friendlyRobber: true },
  twoPlayer: {
    playerCount: 2,
    victoryTarget: 8,
    tradeMode: 'bankOnly',
    twoPlayer: { neutralSeats: false, bankRate: 4 },
  },
};

/** The config for a preset, starting from the defaults. Never fails: presets are tested to be valid. */
export function presetConfig(id: PresetId, playerCount?: 2 | 3 | 4): GameConfig {
  const base = defaultGameConfig();
  const patch: GameConfigPatch =
    playerCount === undefined || id === 'twoPlayer'
      ? PRESET_PATCHES[id]
      : { ...PRESET_PATCHES[id], playerCount };
  const result = applyConfigPatch(base, patch);
  return result.ok ? result.config : base;
}
