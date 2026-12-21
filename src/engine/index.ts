// Public surface of the engine. Nothing else in src/engine is importable from outside.
// See docs/03-game-engine/engine-overview.md and ADR-010 (the protocol reuses these schemas).
export { RULES_VERSION } from './version';
export {
  COLOUR_IDS,
  RESOURCES,
  SEAT_IDS,
  colourIdSchema,
  resourceSchema,
  secretIdSchema,
  seatIdSchema,
  seedSchema,
} from './ids';
export type { ColourId, Resource, SecretId, SeatId, SeedString } from './ids';
export {
  BANK_SUPPLY,
  CONFIG_RANGES,
  CONFIG_SCHEMA_VERSION,
  DEFAULT_FIXED_HAND,
  PRESET_IDS,
  applyConfigPatch,
  defaultGameConfig,
  gameConfigPatchSchema,
  gameConfigSchema,
  parseGameConfig,
  presetConfig,
} from './config';
export type { ConfigIssue, ConfigResult, GameConfig, GameConfigPatch, PresetId } from './config';
