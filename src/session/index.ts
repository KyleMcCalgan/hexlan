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
  buildReplay,
  createGame,
  eventsOf,
  fogOfMap,
  freePortPlaces,
  gameReplaySchema,
  hashState,
  longestRouteThrough,
  mapIssues,
  maxVictoryTarget,
  projectFor,
  replayTables,
  replayView,
  suggestSupplies,
  terrainRange,
  topology,
  turnStarts,
  waysToRoll,
  ALL_TOKENS,
  START_TOKENS,
  SCENARIO_IDS,
  SCENARIOS,
  isDuel,
  mapFor,
  neutralsOf,
  pirateVictimsAt,
  placeMap,
  seasConfig,
  shipTargetsIn,
} from '../engine';
// The formula that judges players' colours is the host's; the picker shows the same answer beforehand.
export {
  CLASSIC_PAINT,
  PAINT_LIMIT,
  isPaintFree,
  nearestFreePaint,
  paintDistance,
  paintOf,
  type SeatTimes,
  type TurnTimes,
} from '../protocol';
export { EMOTE_GAP_MS, EMOTE_IDS } from '../protocol';
export type { Emote, EmoteId } from '../protocol';
export type { LiveStats } from '../engine';
export { ClientSession } from './client-session';
export type { JoinOptions, JoinRoomOptions } from './client-session';
export { HostSession } from './host-session';
export type {
  ComputerGameOptions,
  HostSessionOptions,
  PairingHandle,
  PairingPhase,
} from './host-session';
export { createLocalTable } from './local-table';
export type { LocalTable, LocalTableOptions } from './local-table';
export { SAVE_FORMAT_VERSION, listSavedGames, loadSavedGame, removeSavedGame } from './saved-game';
export type { SaveProblem, SavedGameInfo } from './saved-game';
export {
  COMPUTER_PAINT,
  COMPUTER_PLAYERS,
  computerGameConfig,
  computerLevel,
  computerRules,
  computerSeat,
} from './computer';
export { DAILY_POINTS, dailySeen, dailyOf, dayBefore, dayOf, fastWin, planOf } from './daily';
export type { Daily, DailyPlan, DailyTwist } from './daily';
export { loadOpponent } from './load-opponent';
export type { Opponent } from './load-opponent';
export type { Pace } from './computer';
export type { BotLevel, BotModule } from '../bot';
export { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, readRoomCode } from '../transport';
export type { RelayProblem, RoomStatus } from '../transport';
export { inspectPairingText } from './pairing-check';
export type { PairingTextCheck } from './pairing-check';
export { Store } from './observable';
export type { Observable, Unsubscribe } from './observable';
export { describeReplay } from './replay-card';
export type { OnlineDeps, ReplayKeeper, SessionDeps, SessionTimers } from './deps';
export type { GameHistory } from './history-exchange';
export type {
  ActionOutcome,
  BadgeNews,
  CloseReason,
  ConnectionHealth,
  EmoteNews,
  GameSession,
  GameSummary,
  HostControls,
  ProfilePatch,
  RobberHover,
  SessionError,
  SessionResult,
  SessionStatus,
  TurnClock,
} from './session';
