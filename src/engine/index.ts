// Public surface of the engine. Nothing else in src/engine is importable from outside.
// See docs/03-game-engine/engine-overview.md and ADR-010 (the protocol reuses these schemas).
export { RULES_VERSION } from './version';
export {
  COLOUR_IDS,
  RESOURCES,
  SEAT_IDS,
  colourIdSchema,
  paintSchema,
  resourceSchema,
  secretIdSchema,
  seatIdSchema,
  seedSchema,
} from './ids';
export type { ColourId, Resource, SecretId, SeatId, SeedString } from './ids';
export {
  CONFIG_RANGES,
  CONFIG_SCHEMA_VERSION,
  DEFAULT_FIXED_HAND,
  PRESET_IDS,
  baseBankRate,
  configForPlayers,
  matchingPreset,
  applyConfigPatch,
  defaultGameConfig,
  gameConfigPatchSchema,
  gameConfigSchema,
  parseGameConfig,
  presetConfig,
  seasConfig,
  withPreset,
  DEFAULT_SUPPLIES,
  SUPPLY_RANGES,
  deckCounts,
  maxVictoryTarget,
  suggestSupplies,
  suppliesSchema,
} from './config';
export type {
  ConfigIssue,
  ConfigResult,
  GameConfig,
  GameConfigPatch,
  PresetId,
  Supplies,
} from './config';

// Game rules (S1-M5).
export { applyAction } from './apply';
export type { ApplyResult } from './apply';
export { createGame } from './create';
export { getLegalActions } from './legal';
export type { LegalActions } from './legal';
export { projectEventFor, projectFor, hashView } from './project';
export { hashValue as hashState } from './hash';
export {
  MAX_MOVES,
  REPLAY_SCHEMA_VERSION,
  buildReplay,
  eventsOf,
  gameReplaySchema,
  moveSchema,
  movesSchema,
  replay,
  replayLogSchema,
  replaySetupSchema,
  replayTables,
  replayView,
  turnStarts,
} from './replay';
export type {
  GameReplay,
  LoggedAction,
  Move,
  OpenSeat,
  ReplayLog,
  ReplayResult,
  ReplaySetup,
  ReplayTable,
} from './replay';
export { checkInvariants } from './invariants';
export { gameStateSchema } from './state-schema';
export { REJECT_REASONS, rejectReasonSchema } from './reject';
export type { RejectReason } from './reject';
export {
  ACTION_TYPES,
  actionSchema,
  bundleSchema,
  eventSchema,
  gameDynSchema,
  gameStaticsSchema,
  gameViewSchema,
  mergeView,
  splitView,
} from './schemas';
export type {
  Action,
  ActionType,
  Bundle,
  GameDyn,
  GameEvent,
  GameStatics,
  GameView,
  PublicSeat,
} from './schemas';
export { totalVp, publicVp } from './scoring';
export {
  finishStats,
  gameStatsSchema,
  liveStats,
  liveStatsSchema,
  recordStats,
  startStats,
  statsLogSchema,
  waysToRoll,
} from './stats';
export type { GameStats, LiveStats, SeatStats, StatsLog } from './stats';
export {
  badgeLogSchema,
  badgeNotesSchema,
  finishBadges,
  noteTimeout,
  recordBadges,
  startBadgeLog,
} from './badge-notes';
export type { BadgeLog, BadgeNotes, SeatBadgeNotes } from './badge-notes';
export { RECORD_SCHEMA_VERSION, gameRecordSchema, makeRecord } from './record';
export type { GameRecord, RecordInput, RecordPlayer } from './record';
export { STANDARD_HEXES, topology, topologyOf } from './board/topology';
export {
  MAP_LIMITS,
  buildingSpots,
  centredShape,
  fogOfMap,
  fogSchema,
  freePortPlaces,
  gameMapSchema,
  mapIssues,
  mapNameSchema,
  specificPorts,
  terrainRange,
} from './board/map';
export { foggedHexes, hasFog } from './fog';
export type { Fog, GameMap, MapIssue, MapShape } from './board/map';
export type { Topology } from './board/topology';
export { boardSchema, generateBoard, seenBoardSchema, validateBoard } from './board/generate';
export type { Board, SeenBoard } from './board/generate';
export {
  DEV_CARD_TYPES,
  TERRAINS,
  TERRAIN_RESOURCE,
  SEEN_RESOURCE,
  hexIdSchema,
  edgeIdSchema,
  vertexIdSchema,
} from './ids';
export type { DevCardType, EdgeId, Hand, HexId, OrdinaryTerrain, Terrain, VertexId } from './ids';
export { COSTS } from './hand';
export type { GameState, SeatSetup, SeatState, TradeOffer, TurnPhase, TurnState } from './types';
export { factsOfView, hintsFromView, victimsAt } from './hints';
export type { DuelHints, GameHints } from './hints';
export { pirateVictimsAt, shipTargetsIn } from './hints';

// The expansions (ADR-016).
export { openQuestions } from './flow';
export { answersTo } from './legal';
export { isDuel, neutralsOf } from './duel/seats';
export type { NeutralPlace } from './duel/places';
export type { Question, QuestionKind } from './flow';
export { ALL_TOKENS, START_TOKENS } from './duel/actions';
export { SCENARIO_IDS, SCENARIOS, mapFor, placeMap, scenarioIdSchema } from './seas/scenarios';
export type { Scenario, ScenarioId } from './seas/scenarios';
export { regionOf } from './seas/board';
export { legalPirateHexes, legalShipEdges, movableShips, shipTargets } from './seas/ships';

// What the computer opponent (src/bot, ADR-012) and its simulation judge a position with.
export {
  bankRate,
  factsOf,
  legalCityVertices,
  legalRoadEdges,
  legalRobberHexes,
  legalSettlementVertices,
  roadIssue,
  settlementIssue,
} from './placement';
export type { Facts } from './placement';
export { addHand, canPay, emptyHand, handTotal, subHand } from './hand';
export { longestRoadLength } from './scoring';

// What a tap on a road shows.
export { longestRouteThrough } from './road-route';
