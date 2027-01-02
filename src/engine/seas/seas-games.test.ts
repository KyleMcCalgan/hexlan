import { describe, expect, it } from 'vitest';
import { applyAction } from '../apply';
import { presetConfig, type GameConfig } from '../config';
import { createGame } from '../create';
import { checkInvariants } from '../invariants';
import { getLegalActions } from '../legal';
import { projectFor } from '../project';
import { Rng, seedToState } from '../rng';
import { gameViewSchema } from '../schemas';
import { gameStateSchema } from '../state-schema';
import { boost, randomMove } from '../testing/bot';
import { players } from '../testing/kit';
import { SCENARIOS, SCENARIO_IDS } from './scenarios';

const configOf = (
  id: (typeof SCENARIO_IDS)[number],
  n: 2 | 3 | 4,
  neutralSeats: boolean,
): GameConfig => ({
  ...presetConfig('standard', n),
  victoryTarget: SCENARIOS[id].victoryTarget,
  seas: { scenario: id, ships: 15 },
  ...(n === 2 ? { twoPlayer: { neutralSeats, bankRate: 4 } } : {}),
});

/** Whole random games: nobody is ever stuck, nothing gets lost, and everything fits its schema. */
const TABLES = [
  ['two', 2, false],
  ['two with neutral colours', 2, true],
  ['three', 3, false],
  ['four', 4, false],
] as const;

describe.each(SCENARIO_IDS)('random games of %s', (id) => {
  it.each(TABLES)('for %s players', (_, n, neutral) => {
    const kinds = new Set<string>();
    for (let game = 0; game < 6; game += 1) {
      const rng = new Rng(seedToState(`seas-bot-${game}`));
      let state = createGame(configOf(id, n, neutral), `seas-game-${n}-${game}`, players(n));
      let boosted = -1;
      for (let i = 0; i < 6000 && state.winner === null; i += 1) {
        if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== boosted) {
          boosted = state.turn.turnNumber;
          state = boost(state, rng);
        }
        const move = randomMove(state, rng);
        const r = applyAction(state, move.action, move.seat);
        if (!r.ok) continue;
        kinds.add(move.action.type);
        for (const e of r.events) kinds.add(e.type);
        state = r.state;
        expect(checkInvariants(state)).toEqual([]);
        if (i % 97 === 0) {
          expect(gameStateSchema.safeParse(state).error).toBeUndefined();
          expect(gameViewSchema.safeParse(projectFor(state, 's0')).error).toBeUndefined();
          const all = state.seatOrder.flatMap((s) => getLegalActions(state, s).actions);
          if (state.winner === null) expect(all.length).toBeGreaterThan(0);
        }
      }
      expect(state.winner).not.toBeNull();
    }
    for (const kind of ['BUILD_SHIP', 'MOVE_SHIP', 'MOVE_PIRATE', 'CHOOSE_GOLD', 'BONUS_POINTS'])
      expect(kinds).toContain(kind);
    if (neutral)
      for (const kind of ['PLACE_NEUTRAL', 'GIVE_BACK', 'ROBBER_SENT_HOME', 'KNIGHT_RETIRED'])
        expect(kinds).toContain(kind);
  });
});
