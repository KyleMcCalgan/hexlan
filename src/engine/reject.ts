import { z } from 'zod';

/**
 * Why the engine refuses an action (docs/03-game-engine/actions-and-events.md). Codes only, never
 * free text, and never any hidden information.
 */
export const REJECT_REASONS = [
  'NOT_YOUR_TURN',
  'WRONG_PHASE',
  'GAME_OVER',
  'UNKNOWN_SEAT',
  'INVALID_LOCATION',
  'OCCUPIED',
  'DISTANCE_RULE',
  'NOT_CONNECTED',
  'NO_PIECES_LEFT',
  'INSUFFICIENT_RESOURCES',
  'MUST_ROLL_FIRST',
  'ALREADY_ROLLED',
  'MUST_DISCARD',
  'WRONG_DISCARD_COUNT',
  'DISCARD_NOT_OWED',
  'ROBBER_SAME_HEX',
  'FRIENDLY_ROBBER',
  'NO_STEAL_TARGET',
  'INVALID_STEAL_TARGET',
  'DEV_DECK_EMPTY',
  'DEV_CARD_NOT_OWNED',
  'DEV_CARD_BOUGHT_THIS_TURN',
  'DEV_CARD_ALREADY_PLAYED_THIS_TURN',
  'BANK_EMPTY',
  'INVALID_TRADE',
  'TRADE_NOT_PENDING',
  'TRADE_NOT_ACCEPTED',
  'BANK_RATE_UNAVAILABLE',
  'FREE_ROADS_PENDING',
  'MALFORMED',
  // With the expansions (ADR-016).
  'WRONG_MODE',
  'NOT_ASKED',
  'WRONG_COUNT',
  'PIRATE_NEAR',
  'SHIP_NOT_OPEN',
  'SHIP_BUILT_THIS_TURN',
  'SHIP_ALREADY_MOVED',
  'NO_TOKENS',
  'ONCE_PER_TURN',
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];
export const rejectReasonSchema = z.enum(REJECT_REASONS);

/** Thrown inside a handler to abandon the Immer draft; caught by applyAction. */
export class Rejection extends Error {
  constructor(public readonly reason: RejectReason) {
    super(reason);
  }
}

export function fail(reason: RejectReason): never {
  throw new Rejection(reason);
}
