import { z } from 'zod';
import {
  colourIdSchema,
  paintSchema,
  secretIdSchema,
  seatIdSchema,
  type ColourId,
  type SeatId,
  type SecretId,
} from './ids';
import { badgeNotesSchema, type BadgeNotes } from './badge-notes';
import type { GameStats } from './stats';
import type { GameState } from './types';
import { defined } from './util';

/**
 * One finished game, small enough to keep for ever and to send to another phone (D-081). Every phone
 * that played keeps the same record; the leaderboard is counted from them. Plain JSON.
 */
export const RECORD_SCHEMA_VERSION = 1;

const n = z.number().int().min(0).max(100_000);

const recordPlayerSchema = z.strictObject({
  seat: seatIdSchema,
  /** The player's own random id, the same in every game. Null for a guest whose app sent none. */
  playerId: secretIdSchema.nullable(),
  name: z.string().min(1).max(80),
  colour: colourIdSchema,
  /** The colour of their pieces. Missing in games from before players chose one (D-090). */
  paint: paintSchema.optional(),
  points: n,
  settlements: n,
  cities: n,
  longestRoad: z.boolean(),
  largestArmy: z.boolean(),
  hiddenCards: n,
  roadLength: n,
  knights: n,
  /** Cards from the dice, and what the dice should have brought on average. */
  produced: n,
  expected: z.number().min(0).max(100_000),
  sevens: n,
  /** Cards taken from others with the robber. */
  stolen: n,
  trades: n,
  bankTrades: n,
});
export type RecordPlayer = z.infer<typeof recordPlayerSchema>;

export const gameRecordSchema = z
  .strictObject({
    schema: z.literal(RECORD_SCHEMA_VERSION),
    /** The same on every phone: two records with one id are one game. */
    gameId: secretIdSchema,
    /** When it was won, on the host's calendar clock (epoch milliseconds). */
    finishedAt: z.number().int().min(0),
    durationMs: z.number().int().min(0),
    turns: n,
    winner: seatIdSchema,
    /** In turn order. */
    players: z.array(recordPlayerSchema).min(2).max(4),
    /** The rules it was played with, as they were then. Loose on purpose: later rules have other options. */
    rules: z.record(z.string().max(40), z.unknown()),
    /** What only the badges need (D-111). Missing in games from before them, which earn none. */
    badges: badgeNotesSchema.optional(),
  })
  .refine((r) => r.players.some((p) => p.seat === r.winner), {
    error: 'the winner must have played',
  })
  .refine((r) => new Set(r.players.map((p) => p.seat)).size === r.players.length, {
    error: 'one entry per seat',
  })
  .refine(
    ({ badges, players }) => {
      if (badges === undefined) return true;
      const seats = new Set<string>(players.map((p) => p.seat));
      return (
        (badges.host === null || seats.has(badges.host)) &&
        Object.keys(badges.seats).every((id) => seats.has(id))
      );
    },
    { error: 'badge notes about somebody who did not play' },
  );
export type GameRecord = z.infer<typeof gameRecordSchema>;

export interface RecordInput {
  gameId: SecretId;
  finishedAt: number;
  durationMs: number;
  state: GameState;
  stats: GameStats;
  playerIds: Partial<Record<SeatId, SecretId>>;
  paints?: Partial<Record<SeatId, string>>;
  badges?: BadgeNotes;
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

/** The record of a game that somebody has won. */
export function makeRecord(input: RecordInput): GameRecord {
  const { state, stats, playerIds, paints, badges } = input;
  const { map, ...board } = state.config.board;
  const players = state.seatOrder.map((id): RecordPlayer => {
    const seat = defined(state.seats[id]);
    const s = defined(stats.seats[id]);
    const colour: ColourId = seat.colour;
    const paint = paints?.[id];
    return {
      seat: id,
      playerId: playerIds[id] ?? null,
      name: seat.name,
      colour,
      ...(paint === undefined ? {} : { paint }),
      points: s.points.total,
      settlements: s.points.settlements,
      cities: s.points.cities,
      longestRoad: s.points.longestRoad,
      largestArmy: s.points.largestArmy,
      hiddenCards: s.points.hiddenCards,
      roadLength: s.longestRoad,
      knights: s.knights,
      produced: sum(Object.values(s.produced)),
      expected: s.expected,
      sevens: s.rolls[5] ?? 0,
      stolen: sum(
        state.seatOrder.map((from) => {
          const by = stats.seats[from]?.robbedBy[id];
          return by === undefined ? 0 : by.seven + by.knight;
        }),
      ),
      trades: sum(Object.values(s.trades)),
      bankTrades: s.bank.trades,
    };
  });
  return {
    schema: RECORD_SCHEMA_VERSION,
    gameId: input.gameId,
    finishedAt: Math.max(0, Math.round(input.finishedAt)),
    durationMs: input.durationMs,
    turns: stats.turns,
    winner: defined(state.winner ?? undefined),
    players,
    // Of the map only what names it: the shape would come along with every game.
    rules: {
      ...state.config,
      board: { ...board, ...(map === undefined ? {} : { map: { id: map.id, name: map.name } }) },
    },
    ...(badges === undefined ? {} : { badges }),
  };
}
