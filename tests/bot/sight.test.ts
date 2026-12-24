import { describe, expect, it } from 'vitest';
import { botEventsOf, botViewOf } from '../../src/bot';
import { createGame, projectFor, type GameEvent } from '../../src/engine';
import { computerGameConfig } from '../../src/session/computer';

const SEED = 'sight-test-seed';

describe('what reaches the computer opponent', () => {
  it('is the view without the seed, and leaves the view itself alone', () => {
    const state = createGame(computerGameConfig(), SEED, [
      { id: 's0', name: 'A', colour: 'c1' },
      { id: 's1', name: 'B', colour: 'c2' },
    ]);
    const view = projectFor(state, 's1');
    const before = structuredClone(view);
    const seen = botViewOf(view);
    expect('seed' in seen).toBe(false);
    expect({ ...seen, seed: SEED }).toEqual(before);
    expect(view).toEqual(before);
  });

  it('is the events without the seed of the start', () => {
    const events: GameEvent[] = [
      { type: 'GAME_STARTED', version: 0, seed: SEED, order: ['s0', 's1'] },
      { type: 'TURN_STARTED', version: 1, seat: 's0', turn: 1 },
    ];
    const before = structuredClone(events);
    expect(botEventsOf(events)).toStrictEqual([
      { type: 'GAME_STARTED', version: 0, order: ['s0', 's1'] },
      { type: 'TURN_STARTED', version: 1, seat: 's0', turn: 1 },
    ]);
    expect(events).toEqual(before);
  });
});
