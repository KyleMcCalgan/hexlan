import { applyAction } from './apply';
import { createGame } from './create';
import type { GameConfig } from './config';
import type { SeatId } from './ids';
import type { RejectReason } from './reject';
import type { GameState, SeatSetup } from './types';

export interface LoggedAction {
  actor: SeatId;
  action: unknown;
}

export type ReplayResult =
  { ok: true; state: GameState } | { ok: false; index: number; error: RejectReason };

/** Rebuilds a game from its seed and action log (invariant I-10). */
export function replay(
  config: GameConfig,
  seed: string,
  players: SeatSetup[],
  log: readonly LoggedAction[],
): ReplayResult {
  let state = createGame(config, seed, players);
  for (const [index, entry] of log.entries()) {
    const r = applyAction(state, entry.action, entry.actor);
    if (!r.ok) return { ok: false, index, error: r.error };
    state = r.state;
  }
  return { ok: true, state };
}
