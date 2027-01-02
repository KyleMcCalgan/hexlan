// The opponent of the Seas rules plays whole games. A refused action, a throw or no move at all fails the game.
import { describe, expect, it } from 'vitest';
import { playSeas, pointsOf, type Played } from './seas-kit';

const TURN_LIMIT = 300;

const series = (n: 2 | 3 | 4, games: number): Played[] =>
  Array.from({ length: games }, (_, g) => playSeas(n, `seas-bots-${n}-${g}`, [], TURN_LIMIT));

const share = (games: readonly Played[], type: string) =>
  games.filter((g) => (g.counts.get(type) ?? 0) > 0).length / games.length;

function report(name: string, games: readonly Played[]): void {
  const turns = games.map((g) => g.turns).sort((a, b) => a - b);
  const times = games.flatMap((g) => g.times);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  process.stdout.write(
    `${name}: ${games.length} games, turns median ${turns[turns.length >> 1]}, worst ${turns.at(-1)}; ` +
      `${mean.toFixed(2)} ms a decision, worst ${Math.max(...times).toFixed(1)}\n`,
  );
  expect(mean).toBeLessThan(30);
}

describe.each([
  [2, 60],
  [3, 10],
  [4, 10],
] as const)('%i Seas opponents', (n, count) => {
  it('finish every game by the rules, sail and settle the islands', () => {
    const games = series(n, count);
    report(`${n} players`, games);
    expect(games.filter((g) => g.state.winner === null).map((g) => pointsOf(g.state))).toEqual([]);
    expect(share(games, 'BUILD_SHIP')).toBeGreaterThan(0.9);
    expect(share(games, 'BONUS_POINTS')).toBeGreaterThan(0.9);
  }, 300_000);
});

describe('two Seas opponents without the neutral colours', () => {
  it('finish every game by the rules', () => {
    const patch = { twoPlayer: { neutralSeats: false, bankRate: 4 as const } };
    for (let g = 0; g < 5; g += 1) {
      const played = playSeas(2, `seas-plain-${g}`, [], TURN_LIMIT, patch);
      expect(played.state.winner).not.toBeNull();
    }
  }, 300_000);
});

describe('against the random player of the engine tests', () => {
  it.each([
    [2, ['s1']],
    [3, ['s1', 's2']],
    [4, ['s1', 's2', 's3']],
  ] as const)(
    'one of %i wins nearly always',
    (n, randoms) => {
      let won = 0;
      const games = n === 2 ? 20 : 5;
      for (let g = 0; g < games; g += 1) {
        const played = playSeas(n, `seas-random-${n}-${g}`, randoms, 600);
        if (played.state.winner === 's0') won += 1;
      }
      process.stdout.write(`against random, ${n} players: ${won} of ${games} won\n`);
      expect(won).toBeGreaterThanOrEqual(games - 1);
    },
    300_000,
  );
});
