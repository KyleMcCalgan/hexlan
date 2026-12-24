import { describe, expect, it } from 'vitest';
import { RULE_SETS, STANDARD } from '../../tools/sim/rules';
import { buildReport } from '../../tools/sim/report';
import { isWrong, runShard, type RunOptions } from '../../tools/sim/run';

const options: RunOptions = {
  games: 60,
  a: 'simple',
  b: 'simple',
  seed: 7,
  rules: [STANDARD.name],
  turnLimit: 250,
  check: true,
};

describe('the simulation, small', () => {
  it('plays the standard computer game with no broken invariant and no refused or forced move', () => {
    const part = runShard(options, 0, 1);
    expect(part.games).toHaveLength(60);
    expect(part.games.filter(isWrong)).toEqual([]);
    expect(part.games.filter((g) => g.winner !== null).length).toBeGreaterThan(50);
  });

  it('does the same under every other rule', () => {
    const others = RULE_SETS.filter((r) => r !== STANDARD).map((r) => r.name);
    const part = runShard({ ...options, games: 2, rules: others }, 0, 1);
    expect(part.games).toHaveLength(2 * others.length);
    expect(part.games.filter(isWrong)).toEqual([]);
  });

  it('does not trade back and forth at a harbour that takes one card for one', () => {
    // Games 70 and 82 of seed 1 once did.
    const part = runShard({ ...options, games: 84, seed: 1, rules: ['harbourRates'] }, 0, 1);
    expect(part.games.filter(isWrong)).toEqual([]);
  });

  it('gives the same report for the same options, however the games are shared out', () => {
    const small = { ...options, games: 8 };
    const report = (shards: number) => {
      const parts = Array.from({ length: shards }, (_, i) => runShard(small, i, shards));
      return { ...buildReport(parts, small.rules), times: undefined };
    };
    expect(report(3)).toEqual(report(1));
  });
});
