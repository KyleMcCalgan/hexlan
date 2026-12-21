export {
  BANK_SUPPLY,
  CONFIG_RANGES,
  CONFIG_SCHEMA_VERSION,
  DEFAULT_FIXED_HAND,
  defaultGameConfig,
  gameConfigSchema,
  parseGameConfig,
} from './game-config';
export type { ConfigIssue, ConfigResult, GameConfig } from './game-config';
export { applyConfigPatch, gameConfigPatchSchema } from './patch';
export type { GameConfigPatch } from './patch';
export { PRESET_IDS, presetConfig } from './presets';
export type { PresetId } from './presets';
