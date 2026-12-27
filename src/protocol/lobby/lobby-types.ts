import { z } from 'zod';
import {
  colourIdSchema,
  gameConfigSchema,
  paintSchema,
  secretIdSchema,
  seatIdSchema,
} from '../../engine';
import { shownBadgesSchema } from '../badge';
import { MAX_NAME_LENGTH } from '../constants';

/**
 * The public lobby state the host broadcasts in full on every change (it is under 2 KB).
 * Specification: docs/04-networking/lobby-synchronisation.md. Seat tokens are NOT part of it.
 */
export const LOBBY_SCHEMA_VERSION = 1;

export const seatStateSchema = z.enum([
  'empty',
  'reserved',
  'connected',
  'unstable',
  'disconnected',
]);
export type SeatConnectionState = z.infer<typeof seatStateSchema>;

export const lobbyStatusSchema = z.enum(['open', 'starting', 'started']);
export type LobbyStatus = z.infer<typeof lobbyStatusSchema>;

export const lobbySeatSchema = z.strictObject({
  seat: seatIdSchema,
  /** Empty string while the seat is empty or only reserved. */
  name: z.string().max(MAX_NAME_LENGTH * 2),
  /** The player's shape, given with the seat. */
  colour: colourIdSchema.nullable(),
  /** The colour of their pieces (D-090). Missing in an empty seat, and in games saved before players chose one. */
  paint: paintSchema.optional(),
  state: seatStateSchema,
  ready: z.boolean(),
  isHost: z.boolean(),
  isBot: z.boolean().optional(),
  /** The player's own id (D-081). Missing for a guest. */
  playerId: secretIdSchema.optional(),
  /** The badges this player shows beside the name (D-111). */
  badges: shownBadgesSchema.optional(),
  latencyMs: z.number().int().min(0).max(60_000).optional(),
});
export type LobbySeat = z.infer<typeof lobbySeatSchema>;

export const lobbyStateSchema = z
  .strictObject({
    schema: z.literal(LOBBY_SCHEMA_VERSION),
    sessionId: secretIdSchema,
    status: lobbyStatusSchema,
    config: gameConfigSchema,
    /** Bumped on every config change; a stale SET_READY carries an older value and is ignored. */
    configVersion: z.number().int().min(0),
    seats: z.array(lobbySeatSchema).min(2).max(4),
    hostSeat: seatIdSchema,
    pairing: z.strictObject({ open: z.boolean(), seatHint: seatIdSchema.optional() }),
  })
  .superRefine((l, ctx) => {
    if (l.seats.length !== l.config.playerCount) {
      ctx.addIssue({
        code: 'custom',
        path: ['seats'],
        message: 'seat count must equal playerCount',
      });
    }
    l.seats.forEach((s, i) => {
      if (s.seat !== `s${i}`) {
        ctx.addIssue({
          code: 'custom',
          path: ['seats', i],
          message: 'seats must be s0.. in order',
        });
      }
    });
    if (l.seats.filter((s) => s.isHost).length !== 1) {
      ctx.addIssue({ code: 'custom', path: ['seats'], message: 'exactly one host seat' });
    }
  });
export type LobbyState = z.infer<typeof lobbyStateSchema>;

/** The seat states in which a person occupies the seat. */
export function isOccupied(seat: LobbySeat): boolean {
  return seat.state !== 'empty' && seat.state !== 'reserved';
}
