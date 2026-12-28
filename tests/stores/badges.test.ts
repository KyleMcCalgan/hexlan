import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SUPPLIES, type GameRecord } from '../../src/engine';
import { memoryStorage, type AppStorage } from '../../src/persistence';
import type { GameSummary, SessionDeps } from '../../src/session';
import { gameId, gameRecord, pid } from '../kit/record-kit';
import { newTable } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/** This player's badges from the stored games to the lobby (D-111). */
const seat = (over = {}) => ({
  ownTurns: 40,
  bestRoll: 2,
  blocked: 0,
  discarded: 0,
  fourForOne: 0,
  tradeTurns: 0,
  refusedTurns: 0,
  taken: 0,
  halfway: 5,
  timeouts: 0,
  ...over,
});
const [me, bo] = [pid('n'), pid('b')];

/** A game for two that `me` has lost, with this longest road. */
function game(n: number, roadLength: number, over: Partial<GameRecord> = {}): GameRecord {
  const base = gameRecord(n, [me, bo], 1);
  return {
    ...base,
    rules: { victoryTarget: 15, supplies: { ...DEFAULT_SUPPLIES } },
    players: base.players.map((p, i) => (i === 0 ? { ...p, roadLength } : p)),
    badges: { host: 's1', ownMap: false, timed: false, seats: { s0: seat(), s1: seat() } },
    ...over,
  };
}

async function openApp(storage: AppStorage, deps?: SessionDeps) {
  vi.resetModules();
  const app = await import('../../src/stores');
  if (deps !== undefined) app.useSessionStore.getState().setDeps(deps);
  app.recordFinishedGames();
  await app.connectBadges(() => import('../../src/badges'));
  await app.connectDevice(storage, () => me);
  return app;
}
const settle = () =>
  new Promise((done) => {
    setTimeout(done, 0);
  });
const road = (app: Awaited<ReturnType<typeof openApp>>) =>
  app.useBadgeStore.getState().shelf?.find((b) => b.id === 'long-way-home');

describe('the badges of the player on this device', () => {
  let storage: AppStorage;
  beforeEach(() => {
    storage = memoryStorage(parsers);
  });

  it('are counted from the stored games, and again when one arrives', async () => {
    await storage.records.put(game(1, 8));
    const app = await openApp(storage);
    expect(road(app)).toMatchObject({ grade: 1, count: 1 });
    expect(app.useBadgeStore.getState().shown).toContainEqual({
      id: 'long-way-home',
      grade: 1,
      count: 1,
    });
    await app.useHistoryStore.getState().add([game(2, 12)]);
    expect(road(app)).toMatchObject({ grade: 3, count: 1 });
  });

  it('leave out games from before there were badges', async () => {
    const old = game(1, 15);
    delete old.badges;
    await storage.records.put(old);
    const app = await openApp(storage);
    expect(road(app)).toMatchObject({ grade: null, count: 0 });
    expect(app.useBadgeStore.getState().shown).toEqual([]);
  });

  it('remember what the player has picked, and show nothing that is not earned', async () => {
    await storage.records.put(game(1, 12, { finishedAt: 5 }));
    const first = await openApp(storage);
    first.useBadgeStore.getState().setPicks(['long-way-home', 'king-of-the-hill']);
    await settle();
    expect(first.useBadgeStore.getState().shown).toEqual([
      { id: 'long-way-home', grade: 3, count: 1 },
    ]);
    const second = await openApp(storage);
    expect(second.useBadgeStore.getState().picks).toEqual(['long-way-home', 'king-of-the-hill']);
    second.useBadgeStore.getState().setPicks(null);
    await settle();
    expect(await storage.profile.get('me')).not.toHaveProperty('badges');
  });

  it('stand in the lobby from the start, and change there', async () => {
    await storage.records.put(game(1, 12));
    const app = await openApp(storage, (await newTable()).deps);
    app.useBadgeStore.getState().setPicks(['long-way-home']);
    app.useSessionStore.getState().createHost('Ann');
    const mine = () => app.useSessionStore.getState().session?.lobby.get()?.seats[0]?.badges;
    expect(mine()).toEqual([{ id: 'long-way-home', grade: 3, count: 1 }]);
    app.useBadgeStore.getState().setPicks([]);
    expect(mine()).toEqual([]);
  });

  const secret = (app: Awaited<ReturnType<typeof openApp>>) =>
    app.useBadgeStore.getState().shelf?.find((b) => b.id === 'when-sheep-fly');

  it('have the best flight from the first count on', async () => {
    await storage.records.put(game(1, 8));
    await storage.flights.put({ key: 'flight', best: 30, bestFlyer: 'gull', flyer: 'sheep' });
    vi.resetModules();
    const app = await import('../../src/stores');
    await app.connectBadges(() => import('../../src/badges'));
    const seen: unknown[] = [];
    app.useBadgeStore.subscribe((now, before) => {
      if (now.shelf !== before.shelf) seen.push(secret(app)?.grade);
    });
    await app.connectDevice(storage, () => me);
    expect(seen).toEqual([2]);
    expect(road(app)).toMatchObject({ grade: 1 });
  });

  it('follow a better flight at once, and tell the lobby no more than the grade', async () => {
    const app = await openApp(storage, (await newTable()).deps);
    app.useSessionStore.getState().createHost('Ann');
    const { session } = app.useSessionStore.getState();
    if (session === null) throw new Error('no session');
    const told = vi.spyOn(session, 'setProfile');
    const loud = vi.spyOn(session, 'tellBadge');
    const { choose, landed } = app.useFlightStore.getState();
    choose('robber');
    landed(9);
    expect(secret(app)).toMatchObject({ grade: null, progress: { at: 9, next: 10 } });
    expect(told).not.toHaveBeenCalled();
    landed(27);
    expect(secret(app)).toMatchObject({ grade: 2, count: 1 });
    const badges = [{ id: 'when-sheep-fly', grade: 2, count: 1 }];
    expect(told).toHaveBeenCalledExactlyOnceWith({ badges });
    expect(session.lobby.get()?.seats[0]?.badges).toEqual(badges);
    // A better score within the same grade is nobody's business.
    landed(31);
    expect(secret(app)).toMatchObject({ grade: 2, progress: { at: 31, next: 50 } });
    expect(told).toHaveBeenCalledOnce();
    landed(100);
    expect(told).toHaveBeenLastCalledWith({ badges: [{ ...badges[0], grade: 4 }] });
    await settle();
    expect(loud).not.toHaveBeenCalled();
    expect(app.useBadgeStore.getState().latest).toBeNull();
  });

  it('say what a game has brought, and tell the others about Starlight only', async () => {
    const app = await openApp(storage, (await newTable()).deps);
    const win = async (record: GameRecord) => {
      app.useSessionStore.getState().createHost('Ann');
      const { session } = app.useSessionStore.getState();
      if (session === null) throw new Error('no session');
      const told = vi.spyOn(session, 'tellBadge');
      const summary = { record } as unknown as GameSummary;
      (session as unknown as { summary: { set(s: GameSummary): void } }).summary.set(summary);
      await settle();
      return told;
    };
    const quiet = await win(game(1, 8));
    expect(app.useBadgeStore.getState().latest?.gameId).toBe(gameId(1));
    expect(app.useBadgeStore.getState().latest?.earned).toContainEqual({
      id: 'long-way-home',
      grade: 1,
      count: 1,
      how: 'new',
    });
    expect(quiet).not.toHaveBeenCalled();
    const loud = await win(game(2, 15));
    expect(app.useBadgeStore.getState().latest?.earned[0]).toMatchObject({
      id: 'long-way-home',
      grade: 4,
      how: 'raised',
    });
    expect(loud).toHaveBeenCalledExactlyOnceWith({ id: 'long-way-home', grade: 4, count: 1 });
  });

  it('are simply missing when their code cannot be fetched', async () => {
    vi.resetModules();
    const app = await import('../../src/stores');
    await app.connectBadges(() => Promise.reject(new Error('offline')));
    await app.connectDevice(storage, () => me);
    expect(app.useBadgeStore.getState()).toMatchObject({ rules: null, shelf: null, shown: [] });
  });
});
