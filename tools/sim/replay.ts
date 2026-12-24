import { applyAction, createGame, type GameState } from '../../src/engine';
import { ruleSet } from './rules';
import type { Failure } from './run';

/** The state of a saved failure after its first `upTo` moves (all of them by default). */
export function replayFailure(failure: Failure, upTo = failure.moves.length): GameState {
  const rules = ruleSet(failure.rules);
  const created = createGame(rules.config, failure.seed, [
    { id: 's0', name: 'A', colour: 'c1' },
    { id: 's1', name: 'B', colour: 'c2' },
  ]);
  let state = rules.prepare?.(created) ?? created;
  for (const [n, move] of failure.moves.slice(0, upTo).entries()) {
    const applied = applyAction(state, move.action, move.seat);
    if (!applied.ok) throw new Error(`sim: move ${n} is refused: ${applied.error}`);
    state = applied.state;
  }
  return state;
}
