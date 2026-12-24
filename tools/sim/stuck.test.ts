import { describe, expect, it } from 'vitest';
import { createGame, topologyOf, type GameState, type SeatId } from '../../src/engine';
import { computerGameConfig } from '../../src/session/computer';
import { isStuck } from './stuck';

/**
 * Nobody has pieces left and the deck is empty. Each seat has one settlement and one road, and no city piece to put on
 * it.
 */
function deadlock(): GameState {
  const state = createGame(computerGameConfig(), 'stuck-test-seed', [
    { id: 's0', name: 'A', colour: 'c1' },
    { id: 's1', name: 'B', colour: 'c2' },
  ]);
  const t = topologyOf(state.board);
  const corners = [t.vertices[0], t.vertices[t.vertices.length - 1]];
  state.seatOrder.forEach((id, i) => {
    const v = corners[i] ?? '';
    state.pieces.buildings[v] = { seat: id, kind: 'settlement' };
    state.pieces.roads[t.vertexEdges[v]?.[0] ?? ''] = id;
    const seat = state.seats[id];
    if (seat !== undefined) seat.remaining = { roads: 0, settlements: 0, cities: 0 };
  });
  state.devDeck = [];
  // With no piece left a seat counts as having built them all: 13 points. The target is out of reach.
  state.config = { ...state.config, victoryTarget: 16 };
  state.turn.phase = 'PRE_ROLL';
  state.turn.setupStep = null;
  return state;
}

function changed(change: (state: GameState, id: SeatId) => void): GameState {
  const state = deadlock();
  change(state, 's0');
  return state;
}

const seatOf = (state: GameState, id: SeatId) => {
  const seat = state.seats[id];
  if (seat === undefined) throw new Error('no seat');
  return seat;
};

const knights = (n: number) =>
  Array.from({ length: n }, () => ({ type: 'knight' as const, boughtOnTurn: 1, played: false }));

describe('a stuck game', () => {
  it('is one in which nobody can score again', () => {
    expect(isStuck(deadlock())).toBe(true);
  });

  it('is none while a card is left to buy', () => {
    expect(isStuck(changed((s) => s.devDeck.push('knight')))).toBe(false);
  });

  it('is none while a settlement can become a city', () => {
    expect(isStuck(changed((s, id) => (seatOf(s, id).remaining.cities = 1)))).toBe(false);
  });

  it('is none while the roads that are left reach a place for a house', () => {
    const near = changed((s, id) => (seatOf(s, id).remaining.settlements = 1));
    // One road from its house: every corner there is too close to it.
    expect(isStuck(near)).toBe(true);
    seatOf(near, 's0').remaining.roads = 1;
    expect(isStuck(near)).toBe(false);
  });

  it('is none while knights in hand can take the army', () => {
    expect(isStuck(changed((s, id) => (seatOf(s, id).devCards = knights(2))))).toBe(true);
    expect(isStuck(changed((s, id) => (seatOf(s, id).devCards = knights(3))))).toBe(false);
    const held = changed((s, id) => {
      seatOf(s, id).devCards = knights(3);
      s.awards.largestArmy = { holder: 's1', size: 3 };
      seatOf(s, 's1').playedKnights = 3;
    });
    expect(isStuck(held)).toBe(true);
  });

  it('is none while roads that are left can take the longest road', () => {
    // One road placed: five are needed.
    expect(isStuck(changed((s, id) => (seatOf(s, id).remaining.roads = 3)))).toBe(true);
    expect(isStuck(changed((s, id) => (seatOf(s, id).remaining.roads = 4)))).toBe(false);
  });

  it('is none while somebody has the points and only waits for their turn', () => {
    const points = (n: number) =>
      changed((s, id) => {
        seatOf(s, id).devCards = Array.from({ length: n }, () => ({
          type: 'victory_point' as const,
          boughtOnTurn: 1,
          played: false,
        }));
      });
    expect(isStuck(points(2))).toBe(true);
    expect(isStuck(points(3))).toBe(false);
  });
});
