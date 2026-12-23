import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameRecord } from '../../src/engine';
import { memoryStorage, type AppStorage } from '../../src/persistence';
import type { GameSummary } from '../../src/session';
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
    first.useProfileStore.getState().setColour('c3');
    await settle();
    expect(await storage.profile.get('me')).toEqual({
      key: 'me',
      playerId: pid('n'),
      name: 'Ann',
      colour: 'c3',
    });

    const second = await openApp();
    expect(second.useSessionStore.getState().playerName).toBe('');
    await second.connectDevice(storage, () => pid('x'));
    expect(second.useSessionStore.getState().playerName).toBe('Ann');
    expect(second.useProfileStore.getState()).toMatchObject({ playerId: pid('n'), colour: 'c3' });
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
    const bad = { get: no, all: no, put: no, remove: no };
    const app = await openApp();
    await app.connectDevice({ ...storage, profile: bad, records: bad, durable: true }, newId);
    app.useSessionStore.getState().setPlayerName('Ann');
    await app.useHistoryStore.getState().add([gameRecord(1, [pid('n'), pid('b')])]);
    await settle();
    expect(app.useProfileStore.getState().playerId).toBe(pid('n'));
    expect(app.useHistoryStore.getState().games).toHaveLength(1);
    expect(app.useHistoryStore.getState().durable).toBe(false);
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

  it('plays with the id and the favourite colour, unless somebody has it', async () => {
    await storage.profile.put({ key: 'me', playerId: pid('m'), name: 'Ann', colour: 'c3' });
    const app = await openApp();
    await app.connectDevice(storage, newId);
    const t = await newTable();
    const { useSessionStore } = app;
    useSessionStore.getState().setDeps(t.deps);
    useSessionStore.getState().createHost('Ann');
    expect(useSessionStore.getState().session?.lobby.get()?.seats[0]).toMatchObject({
      playerId: pid('m'),
      colour: 'c3',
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
    expect(t.host.lobby.get()?.seats[1]).toMatchObject({ playerId: pid('m'), colour: 'c3' });
    useSessionStore.getState().discard();
    t.network.flush();
    await t.host.setProfile({ colour: 'c3' });
    const guest = await join();
    expect(t.host.lobby.get()?.seats[1]?.colour).not.toBe('c3');
    expect(guest.lastRejection.get()).toBeNull();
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
