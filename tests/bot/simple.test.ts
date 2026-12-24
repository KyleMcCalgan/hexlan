import { describe, expect, it } from 'vitest';
import { botViewOf } from '../../src/bot';
import { createSimpleBot } from '../../src/bot/simple';
import {
  applyAction,
  createGame,
  emptyHand,
  legalSettlementVertices,
  projectFor,
  topologyOf,
  type Action,
  type GameState,
  type Hand,
  type SeatId,
} from '../../src/engine';
import { computerGameConfig } from '../../src/session/computer';
import { playedMoments } from './positions';

const decide = (state: GameState, seat: SeatId): Action | null =>
  createSimpleBot(seat, () => 0).decide(botViewOf(projectFor(state, seat)));

/** A moment at which somebody may build, to set up positions from. */
const main = playedMoments(['simple-bot-0001']).find(
  (m) => m.state.turn.phase === 'MAIN' && m.state.turn.freeRoadsLeft === 0,
);
if (main === undefined) throw new Error('no moment');
const { seat } = main;

function holding(hand: Partial<Hand>): GameState {
  const state = structuredClone(main?.state) as GameState;
  const mine = state.seats[seat];
  if (mine === undefined) throw new Error('no seat');
  mine.hand = { ...emptyHand(), ...hand };
  mine.devCards = [];
  return state;
}

describe('the simple player', () => {
  it('returns nothing while the game does not wait for it', () => {
    const other = seat === 's0' ? 's1' : 's0';
    expect(decide(main.state, other)).toBeNull();
  });

  it('builds a city when it can pay one, before anything else', () => {
    const state = holding({ ore: 3, grain: 3, brick: 1, lumber: 1, wool: 1 });
    expect(decide(state, seat)?.type).toBe('BUILD_CITY');
  });

  it('trades with the bank when that completes a city, and not otherwise', () => {
    expect(decide(holding({ ore: 3, grain: 1, wool: 4 }), seat)).toMatchObject({
      type: 'BANK_TRADE',
      give: 'wool',
      take: 'grain',
    });
    expect(decide(holding({ wool: 3 }), seat)).toEqual({ type: 'END_TURN' });
  });

  it('discards from what it has most of', () => {
    const state = holding({ wool: 8, ore: 2 });
    state.turn.phase = 'DISCARD';
    state.turn.discardsOwed = { [seat]: 5 };
    expect(decide(state, seat)).toEqual({ type: 'DISCARD', cards: { wool: 5 } });
  });

  it('opens on a place with many ways to roll it and three resources', () => {
    const state = createGame(computerGameConfig(), 'simple-opening', [
      { id: 's0', name: 'A', colour: 'c1' },
      { id: 's1', name: 'B', colour: 'c2' },
    ]);
    const first = state.turn.activeSeat;
    const action = decide(state, first);
    if (action?.type !== 'SETUP_PLACE_SETTLEMENT') throw new Error('no settlement');
    const numbers = (v: string) =>
      (topologyOf(state.board).vertexHexes[v] ?? []).map((h) => state.board.hexes[h]?.token);
    const ways = (v: string) =>
      numbers(v).reduce<number>((n, t) => n + (t ? 6 - Math.abs(7 - t) : 0), 0);
    const all = legalSettlementVertices(state, first, true).map(ways);
    expect(ways(action.vertex)).toBeGreaterThanOrEqual(Math.max(...all) - 3);
    expect(numbers(action.vertex)).toHaveLength(3);
  });

  it('chooses whom to rob and the game accepts it', () => {
    const state = structuredClone(main.state);
    state.turn.phase = 'ROBBER_STEAL';
    state.turn.resumePhase = 'MAIN';
    state.turn.stealTargets = [seat === 's0' ? 's1' : 's0'];
    const action = decide(state, seat);
    expect(action?.type).toBe('STEAL_FROM');
    expect(applyAction(state, action, seat).ok).toBe(true);
  });
});
