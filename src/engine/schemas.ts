import { z } from 'zod';
import { seenBoardSchema } from './board/generate';
import { SUPPLY_RANGES, gameConfigSchema } from './config';
import { hasFog } from './fog';
import { questionSchema } from './flow';
import {
  colourIdSchema,
  devCardTypeSchema,
  edgeIdSchema,
  hexIdSchema,
  resourceSchema,
  seatIdSchema,
  terrainSchema,
  vertexIdSchema,
} from './ids';

/**
 * Wire schemas for actions, events and views (docs/03-game-engine/actions-and-events.md,
 * game-state.md). The protocol's ACTION, STATE and STATE_UPDATE messages carry these (ADR-010).
 */
/** No more than the biggest bank holds. */
const count = z.number().int().min(0).max(SUPPLY_RANGES.bank.max);
/** A bundle of cards; missing resources mean zero. */
export const bundleSchema = z.partialRecord(resourceSchema, count);
export type Bundle = z.infer<typeof bundleSchema>;
const handSchema = z.strictObject({
  brick: count,
  lumber: count,
  wool: count,
  grain: count,
  ore: count,
});

export const actionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('SETUP_PLACE_SETTLEMENT'), vertex: vertexIdSchema }),
  z.strictObject({ type: z.literal('SETUP_PLACE_ROAD'), edge: edgeIdSchema }),
  z.strictObject({ type: z.literal('ROLL_DICE') }),
  z.strictObject({ type: z.literal('DISCARD'), cards: bundleSchema }),
  z.strictObject({ type: z.literal('MOVE_ROBBER'), hex: hexIdSchema }),
  z.strictObject({ type: z.literal('STEAL_FROM'), seat: seatIdSchema }),
  z.strictObject({ type: z.literal('BUILD_ROAD'), edge: edgeIdSchema }),
  z.strictObject({ type: z.literal('BUILD_SETTLEMENT'), vertex: vertexIdSchema }),
  z.strictObject({ type: z.literal('BUILD_CITY'), vertex: vertexIdSchema }),
  z.strictObject({ type: z.literal('BUY_DEV_CARD') }),
  z.strictObject({ type: z.literal('PLAY_KNIGHT') }),
  z.strictObject({ type: z.literal('PLAY_ROAD_BUILDING') }),
  z.strictObject({
    type: z.literal('PLAY_YEAR_OF_PLENTY'),
    take: z.tuple([resourceSchema, resourceSchema]),
  }),
  z.strictObject({ type: z.literal('PLAY_MONOPOLY'), resource: resourceSchema }),
  z.strictObject({
    type: z.literal('BANK_TRADE'),
    give: resourceSchema,
    giveCount: z.number().int().min(1).max(SUPPLY_RANGES.bank.max),
    take: resourceSchema,
  }),
  z.strictObject({
    type: z.literal('PROPOSE_TRADE'),
    give: bundleSchema,
    want: bundleSchema,
    to: z.array(seatIdSchema).min(1).max(3),
  }),
  z.strictObject({
    type: z.literal('RESPOND_TRADE'),
    tradeId: z.string().min(1).max(16),
    accept: z.boolean(),
  }),
  z.strictObject({
    type: z.literal('CONFIRM_TRADE'),
    tradeId: z.string().min(1).max(16),
    with: seatIdSchema,
  }),
  z.strictObject({ type: z.literal('CANCEL_TRADE'), tradeId: z.string().min(1).max(16) }),
  z.strictObject({ type: z.literal('END_TURN') }),
  // The Seas rules.
  z.strictObject({ type: z.literal('SETUP_PLACE_SHIP'), edge: edgeIdSchema }),
  z.strictObject({ type: z.literal('BUILD_SHIP'), edge: edgeIdSchema }),
  z.strictObject({ type: z.literal('MOVE_SHIP'), from: edgeIdSchema, to: edgeIdSchema }),
  /** Null sends the pirate to the edge of the map. */
  z.strictObject({ type: z.literal('MOVE_PIRATE'), hex: hexIdSchema.nullable() }),
  z.strictObject({ type: z.literal('CHOOSE_GOLD'), cards: bundleSchema }),
  // The published rules for two.
  z.strictObject({
    type: z.literal('PLACE_NEUTRAL'),
    owner: seatIdSchema,
    at: z.union([vertexIdSchema, edgeIdSchema]),
  }),
  z.strictObject({ type: z.literal('TOKEN_TRADE') }),
  z.strictObject({ type: z.literal('GIVE_BACK'), cards: bundleSchema }),
  /** Null sends the robber off the board, where there is no desert. */
  z.strictObject({ type: z.literal('TOKEN_ROBBER'), hex: hexIdSchema.nullable() }),
  z.strictObject({ type: z.literal('RETIRE_KNIGHT') }),
]);
export type Action = z.infer<typeof actionSchema>;
export type ActionType = Action['type'];
export const ACTION_TYPES = actionSchema.options.map((o) => o.shape.type.value);

// --- events -----------------------------------------------------------------------------------

const v = z.number().int().min(0);
const bonusSourceSchema = z.enum(['islands']);
const awardName = z.enum(['longestRoad', 'largestArmy']);
const seatBundles = z.partialRecord(seatIdSchema, bundleSchema);
const seatCounts = z.partialRecord(seatIdSchema, z.number().int().min(0).max(1000));

export const eventSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('GAME_STARTED'),
    version: v,
    seed: z.string(),
    order: z.array(seatIdSchema),
  }),
  z.strictObject({
    type: z.literal('SETUP_PLACED'),
    version: v,
    seat: seatIdSchema,
    piece: z.enum(['settlement', 'road', 'ship']),
    at: z.string(),
  }),
  z.strictObject({
    type: z.literal('STARTING_RESOURCES'),
    version: v,
    seat: seatIdSchema,
    gained: bundleSchema,
  }),
  z.strictObject({ type: z.literal('TURN_STARTED'), version: v, seat: seatIdSchema, turn: v }),
  z.strictObject({
    type: z.literal('DICE_ROLLED'),
    version: v,
    seat: seatIdSchema,
    dice: z.tuple([z.number().int().min(1).max(6), z.number().int().min(1).max(6)]),
    total: z.number().int().min(2).max(12),
  }),
  z.strictObject({ type: z.literal('RESOURCES_PRODUCED'), version: v, gains: seatBundles }),
  z.strictObject({
    type: z.literal('PRODUCTION_SHORTAGE'),
    version: v,
    resource: resourceSchema,
    seats: z.array(seatIdSchema),
  }),
  z.strictObject({ type: z.literal('DISCARD_REQUIRED'), version: v, owed: seatCounts }),
  z.strictObject({
    type: z.literal('DISCARDED'),
    version: v,
    seat: seatIdSchema,
    count: v,
    cards: bundleSchema.optional(),
  }),
  z.strictObject({
    type: z.literal('ROBBER_MOVED'),
    version: v,
    seat: seatIdSchema,
    hex: hexIdSchema,
  }),
  z.strictObject({
    type: z.literal('STOLEN'),
    version: v,
    from: seatIdSchema,
    to: seatIdSchema,
    card: resourceSchema.optional(),
  }),
  z.strictObject({
    type: z.literal('BUILT'),
    version: v,
    seat: seatIdSchema,
    piece: z.enum(['road', 'settlement', 'city', 'ship']),
    at: z.string(),
    free: z.boolean().optional(),
    vp: v,
  }),
  /** Tiles that came out of the fog because a piece stands beside them now (D-129). */
  z.strictObject({
    type: z.literal('TILES_FOUND'),
    version: v,
    seat: seatIdSchema,
    tiles: z
      .array(
        z.strictObject({
          hex: hexIdSchema,
          terrain: terrainSchema,
          token: z.number().int().min(2).max(12).nullable(),
        }),
      )
      .min(1)
      .max(3),
  }),
  z.strictObject({
    type: z.literal('DEV_CARD_BOUGHT'),
    version: v,
    seat: seatIdSchema,
    card: devCardTypeSchema.optional(),
    deckCount: v,
  }),
  z.strictObject({
    type: z.literal('DEV_CARD_PLAYED'),
    version: v,
    seat: seatIdSchema,
    card: devCardTypeSchema,
    take: z.array(resourceSchema).optional(),
    resource: resourceSchema.optional(),
    taken: seatCounts.optional(),
  }),
  z.strictObject({
    type: z.literal('TRADE_PROPOSED'),
    version: v,
    tradeId: z.string(),
    from: seatIdSchema,
    give: bundleSchema,
    want: bundleSchema,
    to: z.array(seatIdSchema),
  }),
  z.strictObject({
    type: z.literal('TRADE_RESPONDED'),
    version: v,
    tradeId: z.string(),
    seat: seatIdSchema,
    accept: z.boolean(),
  }),
  z.strictObject({
    type: z.literal('TRADE_COMPLETED'),
    version: v,
    tradeId: z.string(),
    from: seatIdSchema,
    with: seatIdSchema,
    give: bundleSchema,
    want: bundleSchema,
  }),
  z.strictObject({
    type: z.literal('TRADE_CANCELLED'),
    version: v,
    tradeId: z.string(),
    reason: z.enum(['cancelled', 'turn_ended', 'unaffordable', 'replaced']),
  }),
  z.strictObject({
    type: z.literal('BANK_TRADED'),
    version: v,
    seat: seatIdSchema,
    give: resourceSchema,
    giveCount: v,
    take: resourceSchema,
  }),
  z.strictObject({
    type: z.literal('AWARD_CHANGED'),
    version: v,
    award: awardName,
    from: seatIdSchema.nullable(),
    to: seatIdSchema.nullable(),
    size: v,
  }),
  z.strictObject({ type: z.literal('TURN_ENDED'), version: v, seat: seatIdSchema }),
  z.strictObject({
    type: z.literal('GAME_WON'),
    version: v,
    winner: seatIdSchema,
    scores: z.partialRecord(seatIdSchema, v),
    hiddenVp: seatCounts,
  }),
  // The Seas rules.
  z.strictObject({
    type: z.literal('SHIP_MOVED'),
    version: v,
    seat: seatIdSchema,
    from: edgeIdSchema,
    to: edgeIdSchema,
  }),
  z.strictObject({
    type: z.literal('PIRATE_MOVED'),
    version: v,
    seat: seatIdSchema,
    hex: hexIdSchema.nullable(),
  }),
  /** Somebody may choose cards from the bank: how many each of them. */
  z.strictObject({ type: z.literal('GOLD_FOUND'), version: v, owed: seatCounts }),
  z.strictObject({
    type: z.literal('GOLD_CHOSEN'),
    version: v,
    seat: seatIdSchema,
    cards: bundleSchema,
  }),
  z.strictObject({
    type: z.literal('BONUS_POINTS'),
    version: v,
    seat: seatIdSchema,
    source: bonusSourceSchema,
    points: v,
    at: z.string(),
    /** All points of the player that everybody can see. */
    vp: v,
  }),
  // The published rules for two.
  z.strictObject({
    type: z.literal('NEUTRAL_PLACED'),
    version: v,
    /** Who placed it, and the neutral colour it belongs to. */
    seat: seatIdSchema,
    owner: seatIdSchema,
    piece: z.enum(['road', 'settlement']),
    at: z.string(),
  }),
  z.strictObject({
    type: z.literal('TOKENS_GAINED'),
    version: v,
    seat: seatIdSchema,
    count: v,
    from: z.enum(['settlement', 'knight']),
  }),
  z.strictObject({
    type: z.literal('TOKENS_SPENT'),
    version: v,
    seat: seatIdSchema,
    count: v,
    on: z.enum(['trade', 'robber']),
  }),
  /** Cards that go from hand to hand without a trade both agreed to. The two players see which. */
  z.strictObject({
    type: z.literal('CARDS_MOVED'),
    version: v,
    from: seatIdSchema,
    to: seatIdSchema,
    count: v,
    cards: bundleSchema.optional(),
  }),
  z.strictObject({
    type: z.literal('ROBBER_SENT_HOME'),
    version: v,
    seat: seatIdSchema,
    hex: hexIdSchema.nullable(),
  }),
  z.strictObject({ type: z.literal('KNIGHT_RETIRED'), version: v, seat: seatIdSchema }),
]);
export type GameEvent = z.infer<typeof eventSchema>;

// --- view -------------------------------------------------------------------------------------

const turnPhaseSchema = z.enum([
  'SETUP',
  'PRE_ROLL',
  'DISCARD',
  'ROBBER_MOVE',
  'ROBBER_STEAL',
  'MAIN',
  'DECIDE',
  'GAME_OVER',
]);
const remainingSchema = z.strictObject({
  roads: v,
  settlements: v,
  cities: v,
  ships: v.optional(),
});

export const publicSeatSchema = z.strictObject({
  id: seatIdSchema,
  name: z.string().max(80),
  colour: colourIdSchema,
  handCount: v,
  devCardCount: v,
  playedKnights: v,
  remaining: remainingSchema,
  publicVp: v,
  longestRoadLength: v,
  playedDevCards: z.array(devCardTypeSchema),
  bonusVp: z.partialRecord(bonusSourceSchema, v).optional(),
  islands: z.array(z.string().max(4)).max(30).optional(),
  tokens: v.optional(),
});
export type PublicSeat = z.infer<typeof publicSeatSchema>;

const tradeSchema = z.strictObject({
  id: z.string(),
  from: seatIdSchema,
  give: handSchema,
  want: handSchema,
  to: z.array(seatIdSchema),
  responses: z.partialRecord(seatIdSchema, z.enum(['accept', 'decline'])),
});

export const gameViewSchema = z.strictObject({
  schema: z.literal(1),
  rulesVersion: z.number().int().positive(),
  stateVersion: v,
  forSeat: z.union([seatIdSchema, z.literal('public')]),
  config: gameConfigSchema,
  /** Empty in a game with fog. */
  seed: z.string(),
  board: seenBoardSchema,
  /** Null off the board, where only an expansion can send it. */
  robberHex: hexIdSchema.nullable(),
  pirateHex: hexIdSchema.nullable().optional(),
  seatOrder: z.array(seatIdSchema).min(2).max(4),
  seats: z.partialRecord(seatIdSchema, publicSeatSchema),
  me: z
    .strictObject({
      hand: handSchema,
      devCards: z.array(
        z.strictObject({
          type: devCardTypeSchema,
          playable: z.boolean(),
          boughtThisTurn: z.boolean(),
          played: z.boolean(),
        }),
      ),
      totalVp: v,
    })
    .optional(),
  bankCounts: handSchema,
  devDeckCount: v,
  pieces: z.strictObject({
    roads: z.record(edgeIdSchema, seatIdSchema),
    buildings: z.record(
      vertexIdSchema,
      z.strictObject({ seat: seatIdSchema, kind: z.enum(['settlement', 'city']) }),
    ),
    ships: z.record(edgeIdSchema, seatIdSchema).optional(),
  }),
  awards: z.strictObject({
    longestRoad: z.strictObject({ holder: seatIdSchema.nullable(), length: v }),
    largestArmy: z.strictObject({ holder: seatIdSchema.nullable(), size: v }),
  }),
  turn: z.strictObject({
    turnNumber: v,
    activeSeat: seatIdSchema,
    phase: turnPhaseSchema,
    resumePhase: z.enum(['PRE_ROLL', 'MAIN']).nullable(),
    diceRolled: z.boolean(),
    lastRoll: z.tuple([z.number().int(), z.number().int()]).nullable(),
    devCardPlayedThisTurn: z.boolean(),
    freeRoadsLeft: v,
    discardsOwed: seatCounts,
    stealTargets: z.array(seatIdSchema),
    setupStep: z
      .strictObject({
        round: z.union([z.literal(1), z.literal(2)]),
        index: v,
        expecting: z.enum(['settlement', 'road']),
        lastSettlement: vertexIdSchema.nullable(),
      })
      .nullable(),
    /** What players are asked right now (flow.ts). */
    questions: z.array(questionSchema).max(40).optional(),
    shipsBuilt: z.array(edgeIdSchema).max(60).optional(),
    shipMoved: z.literal(true).optional(),
    firstRoll: z.tuple([z.number().int(), z.number().int()]).optional(),
    tokenUsed: z.literal(true).optional(),
    knightRetired: z.literal(true).optional(),
  }),
  pendingTrade: tradeSchema.nullable(),
  winner: seatIdSchema.nullable(),
  /** Only after the game is over. */
  revealed: z.partialRecord(seatIdSchema, z.strictObject({ hiddenVpCards: v })).optional(),
});
export type GameView = z.infer<typeof gameViewSchema>;

/** The parts of a view that never change during a game: sent once in STATE (game-state-synchronisation.md). */
const STATIC_VIEW_KEYS = {
  schema: true,
  rulesVersion: true,
  forSeat: true,
  config: true,
  seed: true,
  board: true,
  seatOrder: true,
} as const;
export const gameStaticsSchema = gameViewSchema.pick(STATIC_VIEW_KEYS);
export type GameStatics = z.infer<typeof gameStaticsSchema>;
/** The changing parts, sent with every STATE_UPDATE. */
export const gameDynSchema = gameViewSchema.omit(STATIC_VIEW_KEYS).extend({
  /** Only with fog, where the board changes as it is found: it takes the place of the one in the statics. */
  board: seenBoardSchema.optional(),
});
export type GameDyn = z.infer<typeof gameDynSchema>;

export function splitView(view: GameView): { statics: GameStatics; dyn: GameDyn } {
  const { schema, rulesVersion, forSeat, config, seed, board, seatOrder, ...dyn } = view;
  return {
    statics: { schema, rulesVersion, forSeat, config, seed, board, seatOrder },
    dyn: hasFog(config.board) ? { ...dyn, board } : dyn,
  };
}

export function mergeView(statics: GameStatics, dyn: GameDyn): GameView {
  const { board = statics.board, ...rest } = dyn;
  return { ...statics, ...rest, board };
}
