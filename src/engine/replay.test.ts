import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import { configForPlayers, presetConfig } from './config';
import { createGame } from './create';
import { projectFor } from './project';
import {
  buildReplay,
  gameReplaySchema,
  replayTables,
  replayView,
  turnStarts,
  type Move,
  type ReplayLog,
} from './replay';
import { Rng, seedToState } from './rng';
import { totalVp } from './scoring';
import { seatOf } from './seats';
import { randomMove } from './testing/bot';
import { players } from './testing/kit';
import type { GameState } from './types';
import { RULES_VERSION } from './version';

const ID = 'g'.repeat(22);

/** A whole random game by the rules, with the state before the first move and after each. */
function game(seed: string, n: 2 | 3 | 4): { log: ReplayLog; states: GameState[] } {
  const base = presetConfig('standard', n);
  const config = { ...(configForPlayers(base, n) ?? base), victoryTarget: 3 };
  const setup = { config, seed, players: players(n) };
  const rng = new Rng(seedToState(`moves-${seed}`));
  const states = [createGame(config, seed, setup.players)];
  const moves: Move[] = [];
  for (let state = states[0]; state?.winner === null; state = states.at(-1)) {
    const move = randomMove(state, rng);
    const r = applyAction(state, move.action, move.seat);
    if (!r.ok) continue;
    states.push(r.state);
    moves.push([move.seat, move.action]);
  }
  return { log: { rulesVersion: RULES_VERSION, setup, moves }, states };
}

const anyGame = fc
  .tuple(
    fc.integer({ min: 0, max: 1_000_000 }),
    fc.constantFrom(2 as const, 3 as const, 4 as const),
  )
  .map(([seed, n]) => game(`seed-${String(seed).padStart(8, '0')}`, n));

describe('replays', () => {
  it('rebuild random games exactly, after storage, with every card open', async () => {
    await fc.assert(
      fc.property(anyGame, ({ log, states }) => {
        const built = buildReplay(ID, log);
        if (built === null) throw new Error('no replay');
        const stored = gameReplaySchema.parse(JSON.parse(JSON.stringify(built)));
        const tables = replayTables(stored);
        expect(tables).toHaveLength(states.length);
        for (const [i, table] of tables.entries()) {
          const state = states[i];
          if (state === undefined) throw new Error('state');
          expect(replayView(stored, table)).toEqual(projectFor(state, 'public'));
          for (const id of state.seatOrder) {
            const seat = seatOf(state, id);
            expect(table.open[id]).toEqual({
              hand: seat.hand,
              cards: seat.devCards.map(({ type, played }) => ({ type, played })),
              points: totalVp(state, seat),
            });
          }
        }
      }),
      { numRuns: 15 },
    );
  });

  it('show one player their own view of a table', () => {
    const { log, states } = game('seed-own-view', 3);
    const built = buildReplay(ID, log);
    const last = states.at(-1);
    if (built === null || last === undefined) throw new Error('no replay');
    const table = replayTables(built).at(-1) ?? built.start;
    const view = replayView(built, table, 's1');
    expect(view.forSeat).toBe('s1');
    expect(view.me?.hand).toEqual(seatOf(last, 's1').hand);
    expect(view.me?.totalVp).toBe(totalVp(last, seatOf(last, 's1')));
  });

  it('refuse moves that are not a whole game', () => {
    const { log } = game('seed-not-whole', 2);
    expect(buildReplay(ID, { ...log, moves: log.moves.slice(0, -1) })).toBeNull();
    expect(buildReplay(ID, { ...log, moves: log.moves.slice(1) })).toBeNull();
    expect(
      buildReplay(ID, { ...log, moves: [...log.moves, ['s0', { type: 'END_TURN' }]] }),
    ).toBeNull();
  });

  it('can be shown when later rules have other options', () => {
    const built = buildReplay(ID, game('seed-later-rules', 2).log);
    if (built === null) throw new Error('no replay');
    const older: Partial<typeof built.config> = { ...built.config };
    delete older.portRates;
    const stored = gameReplaySchema.parse({ ...built, config: { ...older, unheardOf: 7 } });
    expect(replayView(stored, stored.start).config.portRates).toBeDefined();
  });

  it('know where each turn begins', () => {
    const built = buildReplay(ID, game('seed-the-turns', 2).log);
    if (built === null) throw new Error('no replay');
    const tables = replayTables(built);
    const starts = turnStarts(tables);
    // The opening of two players: one, two, two again, one; then the first turn.
    expect(starts.slice(0, 5)).toEqual([0, 2, 4, 6, 8]);
    const turns = starts.slice(4).map((i) => tables[i]?.dyn.turn.turnNumber);
    expect(turns).toEqual(turns.map((_, i) => i + 1));
  });
});
