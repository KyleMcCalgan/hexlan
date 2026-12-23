import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import { presetConfig } from './config';
import { createGame } from './create';
import { hintsFromView } from './hints';
import { getLegalActions } from './legal';
import { projectFor } from './project';
import { Rng, seedToState } from './rng';
import { boost, randomMove } from './testing/bot';
import { mainPhase, bare, giveHand, players, newGame } from './testing/kit';

describe("hints from a seat's own view agree with the engine (one rule path)", () => {
  it('match getLegalActions for every seat at every step of random games', () => {
    for (const [seed, n] of [
      ['hints-a', 3],
      ['hints-b', 4],
      ['hints-c', 2],
    ] as const) {
      const config = {
        ...presetConfig(n === 2 ? 'busyPorts' : 'standard', n),
        victoryTarget: 8,
        friendlyRobber: seed === 'hints-b',
      };
      let state = createGame({ ...config, seatOrderMode: 'random' }, seed, players(n));
      const rng = new Rng(seedToState(`hb-${seed}`));
      let lastTurn = -1;
      for (let i = 0; i < 500 && state.turn.phase !== 'GAME_OVER'; i += 1) {
        if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== lastTurn) {
          lastTurn = state.turn.turnNumber;
          state = boost(state, rng);
        }
        for (const id of state.seatOrder) {
          const hints = hintsFromView(projectFor(state, id));
          const legal = getLegalActions(state, id);
          expect(hints.settlementVertices).toEqual(legal.settlementVertices);
          expect(hints.cityVertices).toEqual(legal.cityVertices);
          expect(hints.roadEdges).toEqual(legal.roadEdges);
          expect(hints.robberHexes).toEqual(legal.robberHexes);
          expect(hints.stealTargets).toEqual(legal.stealTargets);
          expect(hints.bankRates).toEqual(legal.bankRates);
          expect(hints.discardOwed).toBe(legal.discardOwed);
          expect(hints.canRoll).toBe(legal.actions.includes('ROLL_DICE'));
          expect(hints.canEndTurn).toBe(legal.actions.includes('END_TURN'));
          expect(hints.canBuyDevCard).toBe(legal.actions.includes('BUY_DEV_CARD'));
          for (const card of hints.playableCards) {
            const action = {
              knight: 'PLAY_KNIGHT',
              road_building: 'PLAY_ROAD_BUILDING',
              year_of_plenty: 'PLAY_YEAR_OF_PLENTY',
              monopoly: 'PLAY_MONOPOLY',
            }[card as string];
            expect(legal.actions).toContain(action);
          }
        }
        const move = randomMove(state, rng);
        const r = applyAction(state, move.action, move.seat);
        if (r.ok) state = r.state;
      }
    }
  }, 60_000);

  it('says whom the game is waiting for, and nothing for a spectator', () => {
    const s = mainPhase(bare(3));
    const h = hintsFromView(projectFor(s, 's1'));
    expect(h.myTurn).toBe(false);
    expect(h.waitingFor).toEqual(['s0']);
    expect(h.canRoll).toBe(false);
    const pub = hintsFromView(projectFor(s, 'public'));
    expect(pub.seat).toBeNull();
    expect(pub.roadEdges).toEqual([]);
  });

  it('offers rolling at the start of a turn and buying only with the cards', () => {
    const s = bare(3);
    expect(hintsFromView(projectFor(s, 's0')).canRoll).toBe(true);
    const main = mainPhase(s);
    expect(hintsFromView(projectFor(main, 's0')).canBuyDevCard).toBe(false);
    expect(
      hintsFromView(projectFor(giveHand(main, 's0', { ore: 1, wool: 1, grain: 1 }), 's0'))
        .canBuyDevCard,
    ).toBe(true);
    expect(hintsFromView(projectFor(newGame(3), 's0')).settlementVertices).toHaveLength(54);
  });
});
