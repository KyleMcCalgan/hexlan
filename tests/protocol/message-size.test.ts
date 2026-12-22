import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createGame,
  finishStats,
  hashView,
  presetConfig,
  projectEventFor,
  projectFor,
  recordStats,
  splitView,
  startStats,
  type GameEvent,
  type GameState,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { players } from '../../src/engine/testing/kit';
import { encode, envelope } from '../../src/protocol';

/**
 * game-state-synchronisation.md, "Size monitoring": real encoded messages stay well under the 16 KiB
 * wire limit (12 KiB budget), for every seat, through whole random games.
 */
const BUDGET = 12 * 1024;

describe('encoded game messages stay inside the size budget', () => {
  it.each([
    ['size-seed-a', 4],
    ['size-seed-b', 3],
    ['size-seed-c', 2],
  ] as const)('%s with %i players', (seed, n) => {
    const config = {
      ...presetConfig('standard', n),
      victoryTarget: 8,
      seatOrderMode: 'random' as const,
    };
    let state: GameState = createGame(config, seed, players(n));
    const rng = new Rng(seedToState(`size-bot-${seed}`));
    let largestState = 0;
    let largestUpdate = 0;
    let lastTurn = -1;
    let counter = 0;
    let stats = startStats(state);
    for (let i = 0; i < 900 && state.turn.phase !== 'GAME_OVER'; i += 1) {
      if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== lastTurn) {
        lastTurn = state.turn.turnNumber;
        state = boost(state, rng);
      }
      const move = randomMove(state, rng);
      const r = applyAction(state, move.action, move.seat);
      if (!r.ok) continue;
      state = r.state;
      stats = recordStats(stats, state, r.events);
      for (const seat of state.seatOrder) {
        const view = projectFor(state, seat);
        const events: GameEvent[] = r.events.flatMap((e) => projectEventFor(e, seat) ?? []);
        const update = encode(
          envelope(
            {
              t: 'STATE_UPDATE',
              d: {
                version: state.stateVersion,
                dyn: splitView(view).dyn,
                events,
                viewHash: hashView(view),
              },
            },
            (counter += 1),
          ),
        );
        expect(update.ok).toBe(true);
        if (update.ok) largestUpdate = Math.max(largestUpdate, update.value.length);
        if (i % 25 === 0) {
          const full = encode(
            envelope({ t: 'STATE', d: { version: state.stateVersion, view } }, (counter += 1)),
          );
          expect(full.ok).toBe(true);
          if (full.ok) largestState = Math.max(largestState, full.value.length);
        }
      }
    }
    const summary = encode(
      envelope(
        { t: 'GAME_SUMMARY', d: { stats: finishStats(stats, state), durationMs: 5_400_000 } },
        counter + 1,
      ),
    );
    expect(summary.ok && summary.value.length).toBeLessThan(BUDGET);
    expect(largestState).toBeGreaterThan(0);
    expect(largestState).toBeLessThan(BUDGET);
    expect(largestUpdate).toBeLessThan(BUDGET);
    // Recorded for the handoff note: the figures this test saw.
    expect(largestUpdate).toBeLessThan(largestState);
  });
});
