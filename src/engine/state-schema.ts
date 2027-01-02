import { z } from 'zod';
import { boardSchema } from './board/generate';
import { gameConfigSchema } from './config';
import { colourIdSchema, devCardTypeSchema, seatIdSchema } from './ids';
import { flowSchema } from './flow';
import { checkInvariants } from './invariants';
import { gameViewSchema, publicSeatSchema } from './schemas';
import type { GameState } from './types';

/**
 * The whole authoritative state as it comes back from storage (docs/08-storage-and-data/saved-game-format.md).
 * It holds every secret of the game, so it is never part of a message. What a view shows too has the view's shape.
 */
const n = z.number().int().min(0).max(100_000);
const word = z.number().int().min(0).max(0xffffffff);
const view = gameViewSchema.shape;
const seatView = publicSeatSchema.shape;
const devCards = z.array(devCardTypeSchema).max(75);

const seatStateSchema = z.strictObject({
  id: seatIdSchema,
  name: z.string().max(80),
  colour: colourIdSchema,
  hand: view.bankCounts,
  devCards: z
    .array(z.strictObject({ type: devCardTypeSchema, boughtOnTurn: n, played: z.boolean() }))
    .max(75),
  playedKnights: n,
  remaining: z.strictObject({ roads: n, settlements: n, cities: n, ships: n.optional() }),
  longestRoadLength: n,
  bonusVp: seatView.bonusVp,
  islands: seatView.islands,
  tokens: seatView.tokens,
  knightsRetired: n.optional(),
});

export const gameStateSchema: z.ZodType<GameState> = z
  .strictObject({
    schema: z.literal(1),
    rulesVersion: z.number().int().positive(),
    config: gameConfigSchema,
    seed: z.string().max(64),
    rng: z.strictObject({ s: z.tuple([word, word, word, word]) }),
    stateVersion: n,
    board: boardSchema,
    robberHex: view.robberHex,
    pirateHex: view.pirateHex,
    seats: z.partialRecord(seatIdSchema, seatStateSchema),
    seatOrder: view.seatOrder,
    bank: view.bankCounts,
    devDeck: devCards,
    devDiscard: devCards,
    turn: view.turn.omit({ questions: true }).extend({ flow: flowSchema.optional() }),
    pieces: view.pieces,
    awards: view.awards,
    pendingTrade: view.pendingTrade,
    winner: view.winner,
  })
  .superRefine((s, ctx) => {
    const seated = Object.entries(s.seats);
    const sound =
      seated.length === s.seatOrder.length &&
      new Set(s.seatOrder).size === s.seatOrder.length &&
      s.seatOrder.length === s.config.playerCount &&
      s.seatOrder.every((id) => s.seats[id]?.id === id) &&
      s.seatOrder.includes(s.turn.activeSeat);
    // The invariants look every seat up, so they come second.
    const wrong = sound ? checkInvariants(s) : ['seats'];
    if (wrong.length > 0) ctx.addIssue({ code: 'custom', message: wrong.join('; ') });
  });
