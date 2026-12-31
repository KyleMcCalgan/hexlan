import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage, type AppStorage } from '../../src/persistence';
import { COMPUTER_PLAYERS } from '../../src/session/computer';
import { dayBefore, fastWin, twistOf } from '../../src/session';
import { countDaily, dailyGame } from '../../src/stores';
import { gameId, gameRecord, pid } from '../kit/record-kit';
import { parsers } from '../kit/storage-kit';

const ME = pid('A');
const BOT = COMPUTER_PLAYERS.relaxed;
const TODAY = '2027-01-10';
const ago = (n: number): string => (n === 0 ? TODAY : dayBefore(ago(n - 1)));
const won = (n: number) => gameRecord(n, [ME, BOT], 0);
const lost = (n: number) => gameRecord(n, [ME, BOT], 1);

describe('counting the daily island', () => {
  it('starts with nothing', () => {
    expect(countDaily({}, [], TODAY)).toEqual({
      today: { tries: 0, wonOn: null, best: null },
      played: 0,
      won: 0,
    });
  });

  it('a loss keeps the days played and ends the days won', () => {
    const days = {
      [ago(3)]: [gameId(1)],
      [ago(2)]: [gameId(2)],
      [ago(1)]: [gameId(3)],
      [TODAY]: [gameId(4)],
    };
    const count = countDaily(days, [won(1), lost(2), won(3), won(4)], TODAY);
    expect(count).toMatchObject({ played: 4, won: 2 });
  });

  it('today breaks nothing until it is over, and a missed day ends both', () => {
    const games = [won(1), won(2)];
    const days = { [ago(2)]: [gameId(1)], [ago(1)]: [gameId(2)] };
    expect(countDaily(days, games, TODAY)).toMatchObject({ played: 2, won: 2 });
    const lostToday = countDaily({ ...days, [TODAY]: [gameId(3)] }, [...games, lost(3)], TODAY);
    expect(lostToday).toMatchObject({ played: 3, won: 2 });
    const gap = { [ago(3)]: [gameId(1)], [ago(1)]: [gameId(2)] };
    expect(countDaily(gap, games, TODAY)).toMatchObject({ played: 1, won: 1 });
    expect(countDaily({ [ago(2)]: [gameId(1)] }, games, TODAY)).toMatchObject({
      played: 0,
      won: 0,
    });
  });

  it('a later try can win the day, and given up ones are counted', () => {
    const days = { [TODAY]: [gameId(1), gameId(2), gameId(3), gameId(4)] };
    // The second was never finished.
    const count = countDaily(days, [lost(1), won(3), lost(4)], TODAY);
    expect(count.today).toMatchObject({ tries: 4, wonOn: 3, best: { won: true } });
    expect(count).toMatchObject({ played: 1, won: 1 });
    expect(countDaily({ [TODAY]: [gameId(9)] }, [], TODAY)).toMatchObject({
      today: { tries: 1, wonOn: null, best: null },
      played: 0,
    });
  });

  it('counts own turns, whoever went first, and gives the third star for a fast win', () => {
    const limit = fastWin(twistOf(TODAY));
    const first = (turns: number, winner = 0) =>
      dailyGame(gameRecord(1, [ME, BOT], winner, { turns }), TODAY);
    // Going first, the last of these turns is one's own.
    expect(first(2 * limit - 1)).toMatchObject({ turns: limit, stars: 3, mine: 15, theirs: 9 });
    expect(first(2 * limit + 1)).toMatchObject({ turns: limit + 1, stars: 2 });
    expect(first(3, 1)).toMatchObject({ won: false, stars: 1 });
    const second = dailyGame(gameRecord(1, [BOT, ME], 1, { turns: 2 * limit }), TODAY);
    expect(second).toMatchObject({ won: true, turns: limit, stars: 3 });
  });

  it('is about games against the computer only', () => {
    expect(dailyGame(gameRecord(1, [BOT, BOT]), TODAY)).toBeNull();
  });
});

describe('which games were on a daily island', () => {
  let storage: AppStorage;
  beforeEach(() => {
    storage = memoryStorage(parsers);
  });
  const openStore = async () => {
    vi.resetModules();
    return (await import('../../src/stores')).useDailyStore;
  };
  const settle = () => new Promise((done) => setTimeout(done, 0));

  it('are remembered in their order, each once', async () => {
    const store = await openStore();
    await store.getState().load(storage);
    store.getState().began(TODAY, gameId(1));
    store.getState().began(TODAY, gameId(2));
    store.getState().began(TODAY, gameId(1));
    await settle();
    const later = await openStore();
    await later.getState().load(storage);
    expect(later.getState().days).toEqual({ [TODAY]: [gameId(1), gameId(2)] });
  });

  it('also when one began before the storage was open, or in another window', async () => {
    await storage.daily.put({ key: `daily:${TODAY}`, games: [gameId(1)] });
    const store = await openStore();
    store.getState().began(TODAY, gameId(2));
    await store.getState().load(storage);
    await storage.daily.put({ key: `daily:${TODAY}`, games: [gameId(1), gameId(2), gameId(3)] });
    store.getState().began(TODAY, gameId(4));
    await settle();
    expect((await storage.daily.get(`daily:${TODAY}`))?.games).toEqual([1, 2, 3, 4].map(gameId));
    expect(store.getState().days[TODAY]).toHaveLength(4);
  });

  it('are not mixed up with the other things kept beside them', async () => {
    await storage.flights.put({ key: 'flight', best: 1, bestFlyer: 'gull', flyer: 'gull' });
    await storage.daily.put({ key: `daily:${TODAY}`, games: [gameId(1)] });
    expect(await storage.daily.all()).toHaveLength(1);
    expect(await storage.flights.all()).toHaveLength(1);
  });
});
