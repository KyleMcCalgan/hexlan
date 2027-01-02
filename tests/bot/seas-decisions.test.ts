// Single decisions of the Seas opponent, in positions set up by hand.
import { describe, expect, it } from 'vitest';
import { botViewOf, createBot } from '../../src/bot';
import {
  applyAction,
  legalSettlementVertices,
  neutralsOf,
  projectFor,
  topologyOf,
  type Action,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { edit, giveHand } from '../../src/engine/testing/kit';
import { seasStart } from './seas-kit';
import { placeShips, sailing, seaRing, settle } from '../../src/engine/testing/seas-kit';

const decide = (state: GameState, seat: SeatId = 's0'): Action | null =>
  createBot('sharp', seat, () => 0).decide(botViewOf(projectFor(state, seat)));

function accepted(state: GameState, action: Action | null, seat: SeatId = 's0'): GameState {
  const result = applyAction(state, action, seat);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

/** Seat s0 with one settlement on the main island. */
const ashore = (state: GameState): GameState => {
  const [first] = legalSettlementVertices(state, 's0', true);
  if (first === undefined) throw new Error('no corner');
  return settle(state, 's0', first);
};

describe('gold', () => {
  it('takes the cards it lacks', () => {
    const state = edit(giveHand(ashore(sailing()), 's0', { ore: 3 }), (d) => {
      d.turn.phase = 'DECIDE';
      d.turn.flow = [
        { do: 'ask', since: 1, questions: [{ kind: 'gold', seat: 's0', count: 2 }] },
        { do: 'phase', phase: 'MAIN' },
      ];
    });
    const action = decide(state);
    expect(action).toEqual({ type: 'CHOOSE_GOLD', cards: { grain: 2 } });
    accepted(state, action);
  });
});

describe('a piece of a neutral colour', () => {
  it.each(['road', 'settlement'] as const)('places a %s where the rules allow one', (piece) => {
    const state = edit(seasStart(2, 'neutral-pieces'), (d) => {
      d.turn.setupStep = null;
      d.turn.activeSeat = 's0';
      d.turn.phase = 'DECIDE';
      d.turn.flow = [
        { do: 'ask', since: 1, questions: [{ kind: 'neutral', seat: 's0', piece: 'road' }] },
        { do: 'phase', phase: 'MAIN' },
      ];
    });
    // A settlement needs a road of that colour to stand at: lay two first.
    let now = state;
    if (piece === 'settlement') {
      for (let i = 0; i < 2; i += 1) {
        now = accepted(now, decide(now));
        now = edit(now, (d) => {
          d.turn.phase = 'DECIDE';
          d.turn.flow = state.turn.flow;
        });
      }
      now = edit(now, (d) => {
        d.turn.flow = [
          { do: 'ask', since: 1, questions: [{ kind: 'neutral', seat: 's0', piece }] },
          { do: 'phase', phase: 'MAIN' },
        ];
      });
    }
    const action = decide(now);
    expect(action?.type).toBe('PLACE_NEUTRAL');
    if (action?.type === 'PLACE_NEUTRAL') expect(neutralsOf(now)).toContain(action.owner);
    accepted(now, action);
  });
});

/** After a seven, with the robber off the board. */
const thief = (state: GameState): GameState =>
  edit(state, (d) => {
    d.turn.phase = 'ROBBER_MOVE';
    d.turn.resumePhase = 'MAIN';
    d.robberHex = null;
  });

describe('the robber and the pirate', () => {
  it('puts the robber back on the board, on a tile of the other player', () => {
    const start = sailing();
    const [corner] = legalSettlementVertices(start, 's1', true);
    const state = thief(giveHand(settle(start, 's1', corner ?? ''), 's1', { ore: 2 }));
    const action = decide(state);
    expect(action?.type).toBe('MOVE_ROBBER');
    if (action?.type !== 'MOVE_ROBBER') return;
    expect(topologyOf(state.board).vertexHexes[corner ?? '']).toContain(action.hex);
    accepted(state, action);
  });

  it('sends the pirate to the ships of the other player when no tile is worth robbing', () => {
    const start = sailing();
    const ring = seaRing(start);
    const state = thief(
      giveHand(placeShips(start, 's1', ring.edges.slice(0, 3)), 's1', { wool: 3 }),
    );
    const action = decide(state);
    expect(action?.type).toBe('MOVE_PIRATE');
    const after = accepted(state, action);
    expect(after.seats.s0?.hand.wool).toBe(1);
  });

  it('plays on with the robber off the board', () => {
    const state = edit(ashore(sailing()), (d) => {
      d.robberHex = null;
      d.turn.phase = 'PRE_ROLL';
      d.turn.diceRolled = false;
    });
    expect(decide(state)).toEqual({ type: 'ROLL_DICE' });
  });
});

describe('before the end', () => {
  const oneShort = (state: GameState): GameState =>
    edit(state, (d) => {
      d.config.victoryTarget = 3;
      const me = d.seats.s0;
      if (me === undefined) return;
      me.bonusVp = { islands: 1 };
    });

  it('takes the city that wins', () => {
    const state = oneShort(giveHand(ashore(sailing()), 's0', { ore: 3, grain: 2 }));
    const action = decide(state);
    expect(action?.type).toBe('BUILD_CITY');
    expect(accepted(state, action).winner).toBe('s0');
  });

  it('trades with the bank first when that is what it takes', () => {
    let state = oneShort(giveHand(ashore(sailing()), 's0', { ore: 3, grain: 1, wool: 4 }));
    for (let i = 0; i < 3 && state.winner === null; i += 1) state = accepted(state, decide(state));
    expect(state.winner).toBe('s0');
  });
});
