import { z } from 'zod';
import { seatIdSchema } from '../engine';

const ms = z.number().int().min(0);

/** How long one player took (D-116), on the host's clock. Pauses and waiting for others to discard are left out. */
export const seatTimesSchema = z.strictObject({
  /** Placing the first two settlements and roads. It is no part of the turns. */
  openingMs: ms,
  /** From the start of a turn until the dice are rolled. */
  rollMs: ms,
  /** From the roll until the turn is handed on. */
  playMs: ms,
  turns: ms,
  longest: z.strictObject({ ms, turn: ms }).nullable(),
});
export type SeatTimes = z.infer<typeof seatTimesSchema>;

export const turnTimesSchema = z.partialRecord(seatIdSchema, seatTimesSchema);
export type TurnTimes = z.infer<typeof turnTimesSchema>;
