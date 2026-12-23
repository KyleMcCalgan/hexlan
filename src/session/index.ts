// Public surface of the session module. See docs/02-architecture/session-abstraction.md.
// The UI imports the interfaces and types; the implementations are constructed in src/app.
// Option ranges, preset ids and building costs come from the engine; the UI reads them here (it may not import engine values).
export {
  CONFIG_RANGES,
  COSTS,
  PRESET_IDS,
  baseBankRate,
  matchingPreset,
  withPreset,
  presetConfig,
  DEFAULT_SUPPLIES,
  MAP_LIMITS,
  STANDARD_HEXES,
  SUPPLY_RANGES,
  buildingSpots,
  centredShape,
  createGame,
  freePortPlaces,
  mapIssues,
  maxVictoryTarget,
  projectFor,
  suggestSupplies,
  terrainRange,
  topology,
  waysToRoll,
} from '../engine';
// The formula that judges players' colours is the host's; the picker shows the same answer beforehand.
export {
  CLASSIC_PAINT,
  PAINT_LIMIT,
  isPaintFree,
  nearestFreePaint,
  paintDistance,
  paintOf,
} from '../protocol';
export { ClientSession } from './client-session';
export type { JoinOptions } from './client-session';
export { HostSession } from './host-session';
export type { HostSessionOptions, PairingHandle, PairingPhase } from './host-session';
export { createLocalTable } from './local-table';
export type { LocalTable, LocalTableOptions } from './local-table';
export { listSavedGames, loadSavedGame, removeSavedGame } from './saved-game';
export type { SaveProblem, SavedGameInfo } from './saved-game';
export { inspectPairingText } from './pairing-check';
export type { PairingTextCheck } from './pairing-check';
export { Store } from './observable';
export type { Observable, Unsubscribe } from './observable';
export type { SessionDeps, SessionTimers } from './deps';
export type { GameHistory } from './history-exchange';
export type {
  ActionOutcome,
  CloseReason,
  ConnectionHealth,
  GameSession,
  GameSummary,
  HostControls,
  ProfilePatch,
  SessionError,
  SessionResult,
  SessionStatus,
  TurnClock,
} from './session';
