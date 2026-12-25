import { createBot, type BotEvent } from '../../../src/bot';
import {
  applyAction,
  topology,
  type Action,
  type GameState,
  type SeatId,
} from '../../../src/engine';
import { seededRandom } from '../../../tools/sim/random';
import { seen } from '../know/kit';

export const t = topology();

/** What the sharp opponent does here, after having been told of `events`. The engine must accept it. */
export function choose(state: GameState, events: BotEvent[] = [], seat: SeatId = 's0'): Action {
  const bot = createBot('sharp', seat, seededRandom('sharp-test'));
  bot.notice(events, seen(state, seat));
  const action = bot.decide(seen(state, seat));
  if (action === null) throw new Error('no action');
  const applied = applyAction(state, action, seat);
  if (!applied.ok) throw new Error(`refused: ${applied.error}`);
  return action;
}

/** The far end of an edge. */
export const other = (edge: string, from: string): string =>
  t.edgeVertices[edge]?.find((v) => v !== from) ?? '';

export function edgeBetween(a: string, b: string): string {
  const found = t.vertexEdges[a]?.find((e) => t.edgeVertices[e]?.includes(b));
  if (found === undefined) throw new Error(`no edge ${a} ${b}`);
  return found;
}

export function setup(
  state: GameState,
  expecting: 'settlement' | 'road',
  last: string | null,
): void {
  state.turn.phase = 'SETUP';
  state.turn.turnNumber = 0;
  state.turn.setupStep = { round: 2, index: 1, expecting, lastSettlement: last };
}
