import type { Draft } from 'immer';
import { addHand, canPay, emptyHand, subHand } from './hand';
import { RESOURCES, type Hand, type SeatId } from './ids';
import { fail } from './reject';
import type { Rng } from './rng';
import type { Bundle, GameEvent } from './schemas';
import { seatOf } from './seats';
import type { GameState } from './types';

/** What every rule works with while an action is carried out, and the checks they share. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type EventBody = DistributiveOmit<GameEvent, 'version'>;

export interface Ctx {
  s: Draft<GameState>;
  actor: SeatId;
  rng: Rng;
  emit: (event: EventBody) => void;
  /** Goes on with the steps that wait in `turn.flow` (flow.ts). */
  goOn: () => void;
}

export const handFrom = (bundle: Bundle): Hand => ({ ...emptyHand(), ...bundle });
export const bundleOf = (h: Hand): Bundle => {
  const out: Bundle = {};
  for (const r of RESOURCES) if (h[r] > 0) out[r] = h[r];
  return out;
};

export function requireActive(ctx: Ctx): void {
  if (ctx.actor !== ctx.s.turn.activeSeat) fail('NOT_YOUR_TURN');
}

/** The active seat, in the MAIN phase, with no free roads owed (unless `freeRoad`). */
export function requireMain(ctx: Ctx, freeRoad = false): void {
  requireActive(ctx);
  const t = ctx.s.turn;
  if (t.phase === 'PRE_ROLL') fail('MUST_ROLL_FIRST');
  if (t.phase === 'DISCARD') fail('MUST_DISCARD');
  if (t.phase !== 'MAIN') fail('WRONG_PHASE');
  if (!freeRoad && t.freeRoadsLeft > 0) fail('FREE_ROADS_PENDING');
}

export function pay(ctx: Ctx, cost: Partial<Hand>): void {
  const seat = seatOf(ctx.s, ctx.actor);
  if (!canPay(seat.hand, cost)) fail('INSUFFICIENT_RESOURCES');
  seat.hand = subHand(seat.hand, cost);
  ctx.s.bank = addHand(ctx.s.bank, cost);
}
