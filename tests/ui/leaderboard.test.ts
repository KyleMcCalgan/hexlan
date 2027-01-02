import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { GameRecord } from '../../src/engine';
import { couldBe, rivalries, rivalryOf } from '../../src/ui/leaderboard/count';
import { COMPUTER_PLAYERS } from '../../src/session';
import { gameRecord, pid, recordPlayer } from '../kit/record-kit';

const [me, bo, cy] = [pid('a'), pid('b'), pid('c')];
const pair = (n: number, winner: 0 | 1, over: Partial<GameRecord> = {}) =>
  gameRecord(n, [me, bo], winner, over);
const winsOf = (records: GameRecord[]) =>
  rivalries(records, me)[0]?.players.map((p) => [p.name, p.wins]);

describe('who a phone without its id could be', () => {
  const x = pid('x');
  it('offers everybody from earlier games, most games first, but nobody who cannot be it', () => {
    const games = [pair(1, 0), gameRecord(2, [me, cy]), gameRecord(3, [cy, me])];
    expect(couldBe(games, me, x, [me, x]).map((p) => [p.id, p.games])).toEqual([
      [cy, 2],
      [bo, 1],
    ]);
    expect(couldBe(games, me, x, [me, x, cy]).map((p) => p.id)).toEqual([bo]);
    // They have played each other.
    expect(couldBe([...games, gameRecord(4, [me, cy, x])], me, x, []).map((p) => p.id)).toEqual([
      bo,
    ]);
    expect(couldBe([gameRecord(5, [bo, cy])], me, x, [])).toEqual([]);
  });
});

describe('leaderboard', () => {
  it('keeps games with the Seas rules apart from all others', () => {
    const { relaxed } = COMPUTER_PLAYERS;
    const seas = { rules: { seas: { scenario: 'shores' } } };
    const games = [
      pair(1, 0),
      pair(2, 1, seas),
      pair(3, 1, seas),
      gameRecord(4, [me, relaxed], 0, seas),
    ];
    const all = rivalries(games, me);
    expect(all.map((r) => [r.seas, r.computer, r.games.length])).toEqual([
      [false, false, 1],
      [true, true, 1],
      [true, false, 2],
    ]);
    const last = pair(5, 0, seas);
    expect(rivalryOf(games, last, me)?.games).toHaveLength(3);
  });

  it('keeps the computer apart: never the main rivalry, and last', () => {
    const { relaxed, sharp } = COMPUTER_PLAYERS;
    const alone = [2, 3, 4].map((n) => gameRecord(n, [me, sharp], 0));
    const games = [pair(1, 1), ...alone, gameRecord(5, [me, relaxed], 1)];
    expect(rivalries(games, me).map((r) => [r.key, r.computer, r.games.length])).toEqual([
      [bo, false, 1],
      [relaxed, true, 1],
      [sharp, true, 3],
    ]);
    expect(rivalries(alone, me).map((r) => r.computer)).toEqual([true]);
    expect(couldBe(games, me, pid('x'), [me]).map((p) => p.id)).toEqual([bo]);
  });

  it('has nothing without games or without an id', () => {
    expect(rivalries([], me)).toEqual([]);
    expect(rivalries([pair(1, 0)], null)).toEqual([]);
  });

  it('counts wins by player id, whatever the seat, and shows this player first', () => {
    const swapped = gameRecord(3, [bo, me], 0); // Bo hosted and won
    expect(winsOf([pair(1, 1), pair(2, 0), swapped])).toEqual([
      ['A', 1],
      ['B', 2],
    ]);
  });

  it('gives the current and the longest streak, in the order the games ended', () => {
    const games = [pair(4, 1), pair(1, 0), pair(3, 0), pair(2, 0), pair(5, 1)];
    const r = rivalries(games, me)[0];
    expect(r?.games.map((g) => g.gameId)).toEqual(
      [5, 4, 3, 2, 1].map((n) => gameRecord(n, []).gameId),
    );
    expect(r?.current).toEqual({ id: bo, wins: 2 });
    expect(r?.longest).toEqual({ id: me, wins: 3 });
  });

  it('adds up the totals', () => {
    const game = (n: number, over: Parameters<typeof recordPlayer>[2]) =>
      pair(n, 0, { players: [recordPlayer(0, me, over), recordPlayer(1, bo)] });
    const r = rivalries(
      [
        game(1, { points: 15, roadLength: 9, stolen: 4, sevens: 2, produced: 50, expected: 44.6 }),
        game(2, { points: 10, roadLength: 5, stolen: 1, sevens: 5, produced: 30, expected: 38 }),
      ],
      me,
    )[0];
    expect(r?.players[0]).toMatchObject({
      averagePoints: 12.5,
      bestPoints: 15,
      longestRoad: 9,
      stolen: 5,
      sevens: 7,
      luck: -2.6,
    });
  });

  it('shows the latest names, and the own name as it is now', () => {
    const old = pair(1, 0, {
      players: [recordPlayer(0, me, { name: 'An' }), recordPlayer(1, bo, { name: 'Bobby' })],
    });
    const later = pair(2, 1, {
      players: [recordPlayer(0, me, { name: 'Ann' }), recordPlayer(1, bo, { name: 'Bo' })],
    });
    const names = (own?: string) => rivalries([later, old], me, own)[0]?.players.map((p) => p.name);
    expect(names()).toEqual(['Ann', 'Bo']);
    expect(names('Annie')).toEqual(['Annie', 'Bo']);
  });

  it('puts the opponent with the most games on top and the rest by their latest game', () => {
    const games = [
      pair(1, 0),
      pair(2, 0),
      gameRecord(3, [me, cy]),
      gameRecord(4, [me, bo, cy], 2),
      gameRecord(5, [me, pid('d')]),
    ];
    const r = rivalries(games, me);
    expect(r.map((x) => x.players.length)).toEqual([2, 2, 3, 2]);
    expect(r[0]?.key).toBe(bo);
    expect(r[1]?.key).toBe(pid('d'));
    expect(r[2]?.players.map((p) => p.name)).toEqual(['A', 'C', 'B']);
  });

  it('leaves out games with a guest, games of others, and a player who is there twice', () => {
    const odd = [
      gameRecord(1, [me, null]),
      gameRecord(2, [bo, cy]),
      gameRecord(3, [me, me]),
      gameRecord(4, [me, bo, bo]),
    ];
    expect(rivalries(odd, me)).toEqual([]);
  });

  it('counts the game just won once, stored or not', () => {
    const last = pair(3, 0);
    for (const known of [[pair(1, 1)], [pair(1, 1), last]])
      expect(rivalryOf(known, last, me)?.players.map((p) => p.wins)).toEqual([1, 1]);
    expect(rivalryOf([], gameRecord(1, [me, null]), me)).toBeNull();
    expect(rivalryOf([], last, null)).toBeNull();
  });

  it('holds for any games: wins add up to games, and streaks fit into them', async () => {
    const anyone = fc.constantFrom(me, bo, cy, pid('d'), null);
    const game = fc.record({
      ids: fc.array(anyone, { minLength: 2, maxLength: 4 }),
      winner: fc.nat(1),
      /** Where it stands in the storage. */
      place: fc.nat(),
    });
    await fc.assert(
      fc.property(fc.array(game, { maxLength: 40 }), (list) => {
        const records = list.map((g, i) => gameRecord(i, g.ids, g.winner));
        const all = rivalries(records, me);
        for (const r of all) {
          expect(r.players.reduce((sum, p) => sum + p.wins, 0)).toBe(r.games.length);
          const wins = (id: string) => r.players.find((p) => p.id === id)?.wins ?? 0;
          expect(r.current.wins).toBeGreaterThan(0);
          expect(r.current.wins).toBeLessThanOrEqual(r.longest.wins);
          expect(r.longest.wins).toBeLessThanOrEqual(wins(r.longest.id));
          expect(r.players[0]?.id).toBe(me);
          expect(r.games.length).toBeLessThanOrEqual(all[0]?.games.length ?? 0);
        }
        // Every game counts at most once, and the order they are stored in does not matter.
        const counted = all.flatMap((r) => r.games.map((g) => g.gameId));
        expect(new Set(counted).size).toBe(counted.length);
        const shuffled = records
          .map((r, i) => ({ r, k: list[i]?.place ?? 0 }))
          .sort((a, b) => a.k - b.k)
          .map((x) => x.r);
        expect(rivalries(shuffled, me)).toEqual(all);
      }),
    );
  });
});
