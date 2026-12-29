import { beforeEach, describe, expect, it, vi } from 'vitest';
import { presetConfig, type GameRecord } from '../../src/engine';
import { memoryStorage, type AppStorage } from '../../src/persistence';
import { CLASSIC_PAINT, PAINT_LIMIT, paintDistance, type GameSummary } from '../../src/session';
import { gameId, gameRecord, pid } from '../kit/record-kit';
import { newTable } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/** The stores of an app that has just been opened. */
async function openApp() {
  vi.resetModules();
  return import('../../src/stores');
}
const settle = () =>
  new Promise((done) => {
    setTimeout(done, 0);
  });
const newId = () => pid('n');

describe('what the device remembers', () => {
  let storage: AppStorage;
  beforeEach(() => {
    storage = memoryStorage(parsers);
  });

  it('makes an id once, and brings name, colour and id back at the next start', async () => {
    const first = await openApp();
    await first.connectDevice(storage, newId);
    first.useSessionStore.getState().setPlayerName('Ann');
    first.useProfileStore.getState().setPaint('#7a3fc0');
    await settle();
    expect(await storage.profile.get('me')).toEqual({
      key: 'me',
      playerId: pid('n'),
      name: 'Ann',
      colour: null,
      paint: '#7a3fc0',
    });

    const second = await openApp();
    expect(second.useSessionStore.getState().playerName).toBe('');
    await second.connectDevice(storage, () => pid('x'));
    expect(second.useSessionStore.getState().playerName).toBe('Ann');
    expect(second.useProfileStore.getState()).toMatchObject({
      playerId: pid('n'),
      paint: '#7a3fc0',
    });
  });

  it('keeps a name that was typed while the storage was opening', async () => {
    await storage.profile.put({ key: 'me', playerId: pid('m'), name: 'Old', colour: 'c2' });
    const app = await openApp();
    app.useSessionStore.getState().setPlayerName('New');
    await app.connectDevice(storage, newId);
    expect(app.useSessionStore.getState().playerName).toBe('New');
    expect(await storage.profile.get('me')).toMatchObject({ playerId: pid('m'), name: 'New' });
  });

  it('works on when the storage fails', async () => {
    const no = () => Promise.reject(new Error('no disk'));
    const bad = { get: no, all: no, keys: no, put: no, remove: no };
    const app = await openApp();
    await app.connectDevice({ ...storage, profile: bad, records: bad, durable: true }, newId);
    app.useSessionStore.getState().setPlayerName('Ann');
    await app.useHistoryStore.getState().add([gameRecord(1, [pid('n'), pid('b')])]);
    await settle();
    expect(app.useProfileStore.getState().playerId).toBe(pid('n'));
    expect(app.useHistoryStore.getState().games).toHaveLength(1);
    expect(app.useHistoryStore.getState().durable).toBe(false);
  });

  it('brings the rest back when only the hidden game cannot be read', async () => {
    await storage.profile.put({ key: 'me', playerId: pid('m'), name: 'Ann', colour: null });
    await storage.records.put(gameRecord(1, [pid('m'), pid('b')]));
    const no = () => Promise.reject(new Error('no disk'));
    const flights = { get: no, all: no, keys: no, put: no, remove: no };
    const app = await openApp();
    await app.connectDevice({ ...storage, flights }, newId);
    expect(app.useSessionStore.getState().playerName).toBe('Ann');
    expect(app.useHistoryStore.getState().games).toHaveLength(1);
    expect(app.useFlightStore.getState().best).toBe(0);
  });

  it('keeps games from before the storage was open, and never replaces one', async () => {
    const game = (n: number, winner = 0): GameRecord => gameRecord(n, [pid('n'), pid('b')], winner);
    await storage.records.put(game(1));
    const app = await openApp();
    const history = app.useHistoryStore;
    await history.getState().add([game(2), game(2, 1)]);
    await app.connectDevice(storage, newId);
    await history.getState().add([game(1, 1), game(3)]);
    // Another window has stored number 4 meanwhile.
    await storage.records.put(game(4));
    await history.getState().add([game(4, 1)]);
    const kept = await storage.records.all();
    expect(kept.map((r) => r.gameId)).toEqual([1, 2, 3, 4].map(gameId));
    expect(kept.every((r) => r.winner === 's0')).toBe(true);
  });

  it('plays with the id and the favourite colour, or the nearest one when somebody has it', async () => {
    const pink = CLASSIC_PAINT.c3;
    // As it was stored before there were free colours.
    await storage.profile.put({ key: 'me', playerId: pid('m'), name: 'Ann', colour: 'c3' });
    const app = await openApp();
    await app.connectDevice(storage, newId);
    const t = await newTable();
    const { useSessionStore } = app;
    useSessionStore.getState().setDeps(t.deps);
    useSessionStore.getState().createHost('Ann');
    expect(useSessionStore.getState().session?.lobby.get()?.seats[0]).toMatchObject({
      playerId: pid('m'),
      colour: 'c1',
      paint: pink,
    });

    const join = async () => {
      useSessionStore.getState().discard();
      const pairing = await t.host.addPlayer();
      if (!pairing.ok) throw new Error('no pairing');
      await useSessionStore.getState().join(pairing.handle.offerText, 'Ann');
      const session = useSessionStore.getState().session;
      if (session?.role !== 'client') throw new Error('no client');
      await pairing.handle.submitAnswer(session.answerText);
      t.network.flush();
      return session;
    };
    await join();
    expect(t.host.lobby.get()?.seats[1]).toMatchObject({ playerId: pid('m'), paint: pink });
    useSessionStore.getState().discard();
    t.network.flush();
    await t.host.setProfile({ paint: pink });
    const guest = await join();
    const got = t.host.lobby.get()?.seats[1]?.paint ?? '';
    expect(paintDistance(got, pink)).toBeGreaterThanOrEqual(PAINT_LIMIT);
    expect(paintDistance(got, pink)).toBeLessThan(PAINT_LIMIT + 0.03);
    expect(guest.lastRejection.get()).toBeNull();
  });

  /** This phone, whose profile and games are in `storage`, joins a host who has played with Bo. */
  async function joinHostOfBo(ownGames: GameRecord[], hostGames: GameRecord[]) {
    await storage.profile.put({ key: 'me', playerId: pid('x'), name: 'Bo', colour: null });
    await storage.records.put(...ownGames);
    const app = await openApp();
    await app.connectDevice(storage, newId);
    app.followIdentity();
    const hostApp = await openApp();
    const hostStorage = memoryStorage(parsers);
    await hostStorage.profile.put({ key: 'me', playerId: pid('a'), name: 'Ann', colour: null });
    await hostStorage.records.put(...hostGames);
    await hostApp.connectDevice(hostStorage, newId);
    const t = await newTable();
    hostApp.useSessionStore
      .getState()
      .setDeps({ ...t.deps, history: hostApp.useHistoryStore.getState() });
    hostApp.useSessionStore.getState().createHost('Ann');
    const host = hostApp.useSessionStore.getState().session;
    if (host?.role !== 'host') throw new Error('no host');
    const pairing = await host.addPlayer();
    if (!pairing.ok) throw new Error('no pairing');
    app.useSessionStore.getState().setDeps({ ...t.deps, history: app.useHistoryStore.getState() });
    await app.useSessionStore.getState().join(pairing.handle.offerText, 'Bo');
    const guest = app.useSessionStore.getState().session;
    if (guest?.role !== 'client') throw new Error('no client');
    await pairing.handle.submitAnswer(guest.answerText);
    t.network.flush();
    const pass = async () => {
      for (let i = 0; i < 20; i += 1) {
        await settle();
        t.tick(200);
      }
    };
    await pass();
    return { app, hostApp, hostStorage, host, guest, pass };
  }

  it('gets its old id and all earlier games back when the host says who it is', async () => {
    // Two games before the phone was emptied, one after it on each side's record.
    const later = gameRecord(3, [pid('a'), pid('x')], 1);
    const s = await joinHostOfBo(
      [later],
      [gameRecord(1, [pid('a'), pid('b')]), gameRecord(2, [pid('b'), pid('a')]), later],
    );
    expect(s.app.useProfileStore.getState().playerId).toBe(pid('x'));
    expect(s.hostApp.linkPlayer(s.host, 's1', pid('b'))).toBe(true);
    await s.pass();
    expect((await storage.profile.get('me'))?.playerId).toBe(pid('b'));
    for (const kept of [await storage.records.all(), await s.hostStorage.records.all()]) {
      expect(kept.map((r) => r.gameId)).toEqual([1, 2, 3].map(gameId));
      for (const r of kept)
        expect(r.players.map((p) => p.playerId).sort()).toEqual([pid('a'), pid('b')]);
    }
  });

  it('never makes one person of two who have played each other', async () => {
    const both = gameRecord(1, [pid('a'), pid('b'), pid('x')]);
    const s = await joinHostOfBo([], [both]);
    expect(s.hostApp.linkPlayer(s.host, 's1', pid('b'))).toBe(false);
    expect(s.hostApp.linkPlayer(s.host, 's1', pid('a'))).toBe(false);
    expect(s.host.lobby.get()?.seats[1]?.playerId).toBe(pid('x'));
    expect(await s.hostStorage.records.all()).toEqual([both]);
  });

  it.each([
    ['an empty phone takes the id of the seat', [], 'b'],
    ['a phone with games of its own only stands in', [gameRecord(5, [pid('x'), pid('c')])], 'x'],
  ])('called back into a running game, %s', async (_, own, expected) => {
    await storage.profile.put({ key: 'me', playerId: pid('x'), name: 'Bo', colour: null });
    await storage.records.put(...own);
    const app = await openApp();
    await app.connectDevice(storage, newId);
    app.followIdentity();
    const t = await newTable({
      players: ['Bo'],
      playerIds: [pid('a'), pid('b')],
      config: presetConfig('twoPlayer'),
    });
    await t.clients[0]?.setReady(true);
    t.network.flush();
    await t.host.setReady(true);
    expect(await t.host.start()).toEqual({ ok: true });
    t.network.flush();
    await t.clients[0]?.leave();
    t.tick(500);
    const pairing = await t.host.reconnectSeat('s1');
    if (!pairing.ok) throw new Error('no pairing');
    app.useSessionStore.getState().setDeps(t.deps);
    await app.useSessionStore.getState().join(pairing.handle.offerText, 'Bo');
    const guest = app.useSessionStore.getState().session;
    if (guest?.role !== 'client') throw new Error('no client');
    await pairing.handle.submitAnswer(guest.answerText);
    t.network.flush();
    expect(guest.status.get()).toBe('playing');
    expect(app.useProfileStore.getState().playerId).toBe(pid(expected));
    expect(t.host.lobby.get()?.seats[1]?.playerId).toBe(pid('b'));
  });

  it('stores a game when it is won, once', async () => {
    const app = await openApp();
    await app.connectDevice(storage, newId);
    app.recordFinishedGames();
    app.useSessionStore.getState().setDeps((await newTable()).deps);
    app.useSessionStore.getState().createHost('Ann');
    const session = app.useSessionStore.getState().session;
    const record = gameRecord(1, [pid('n'), pid('b')]);
    const summary = { record } as unknown as GameSummary;
    (session as unknown as { summary: { set(s: GameSummary): void } }).summary.set(summary);
    (session as unknown as { summary: { set(s: GameSummary): void } }).summary.set({ ...summary });
    await settle();
    expect(await storage.records.all()).toEqual([record]);
    expect(app.useHistoryStore.getState().games).toEqual([record]);
  });
});

describe('what is chosen for games against the computer', () => {
  it('is remembered, and nothing is stored before it is chosen', async () => {
    const storage = memoryStorage(parsers);
    const first = await openApp();
    await first.connectDevice(storage, newId);
    expect(await storage.profile.get('me')).not.toHaveProperty('opponent');
    first.useProfileStore.getState().setOpponent('sharp');
    first.useProfileStore.getState().setPace('fast');
    await settle();

    const second = await openApp();
    await second.connectDevice(storage, () => pid('x'));
    expect(second.useProfileStore.getState()).toMatchObject({ opponent: 'sharp', pace: 'fast' });
  });
});
