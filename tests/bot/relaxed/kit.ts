import { createRelaxedBot } from '../../../src/bot/relaxed';
import { RELAXED_WEIGHTS, type RelaxedWeights } from '../../../src/bot/relaxed/weights';
import { applyAction, type Action, type GameState, type SeatId } from '../../../src/engine';
import { seededRandom } from '../../../tools/sim/random';
import { seen } from '../know/kit';

/** What the relaxed opponent does here. The engine must accept it. */
export function choose(
  state: GameState,
  seed = 'relaxed-test',
  weights: Partial<RelaxedWeights> = {},
  seat: SeatId = 's0',
): Action {
  const bot = createRelaxedBot(seat, seededRandom(seed), { ...RELAXED_WEIGHTS, ...weights });
  const action = bot.decide(seen(state, seat));
  if (action === null) throw new Error('no action');
  const applied = applyAction(state, action, seat);
  if (!applied.ok) throw new Error(`refused: ${applied.error}`);
  return action;
}
