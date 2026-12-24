import { describe, expect, it } from 'vitest';
import { BOTS } from './bots';
import { playGame } from './play';
import { replayFailure } from './replay';
import { STANDARD } from './rules';
import type { Failure } from './run';

describe('a saved failure', () => {
  it('is played again up to any move', () => {
    const seed = 'replay-test-seed';
    const result = playGame({
      seed,
      config: STANDARD.config,
      bots: { s0: { id: 'a', make: BOTS.simple }, s1: { id: 'b', make: BOTS.simple } },
      turnLimit: 3,
      check: true,
    });
    const failure: Failure = {
      rules: STANDARD.name,
      index: 0,
      seed,
      a: 'simple',
      b: 'simple',
      s0: 'a',
      reasons: ['turnLimit'],
      moves: result.moves,
    };
    const saved = JSON.parse(JSON.stringify(failure)) as Failure;
    expect(replayFailure(saved).turn.turnNumber).toBe(result.turns);
    expect(replayFailure(saved, 5).stateVersion).toBe(5);
    expect(replayFailure(saved, 0).pieces.buildings).toEqual({});
  });
});
