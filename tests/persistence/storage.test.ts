import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { memoryStorage, openStorage, type Profile } from '../../src/persistence';
import { gameId, gameRecord } from '../kit/record-kit';
import { parsers } from '../kit/storage-kit';

const me: Profile = { key: 'me', playerId: 'p'.repeat(22), name: 'Ann', colour: 'c2' };
const entry = (n: number) => ({
  sessionId: String(n).padStart(22, 's'),
  seat: 's1' as const,
  seatToken: 't'.repeat(22),
  hostName: 'Bo',
  savedAt: n,
});

for (const [name, open] of [
  ['IndexedDB', () => openStorage(parsers)],
  ['memory', () => Promise.resolve(memoryStorage(parsers))],
] as const) {
  describe(`device storage (${name})`, () => {
    it('gives back what was put, replaces by key, lists in key order and removes', async () => {
      const s = await open();
      expect(s.durable).toBe(name === 'IndexedDB');
      expect(await s.profile.get('me')).toBeNull();
      await s.profile.put(me);
      await s.profile.put({ ...me, name: 'Anna' });
      expect(await s.profile.all()).toEqual([{ ...me, name: 'Anna' }]);
      await s.rejoin.put(entry(2), entry(1));
      expect((await s.rejoin.all()).map((e) => e.savedAt)).toEqual([1, 2]);
      expect(await s.rejoin.keys()).toEqual([entry(1).sessionId, entry(2).sessionId]);
      await s.rejoin.remove(entry(1).sessionId, entry(2).sessionId);
      expect(await s.rejoin.all()).toEqual([]);
    });

    it('skips an entry that is not valid', async () => {
      const s = await open();
      await s.rejoin.put({ ...entry(3), seat: 'x' as 's1' }, entry(4));
      expect(await s.rejoin.all()).toEqual([entry(4)]);
      expect(await s.rejoin.get(entry(3).sessionId)).toBeNull();
      expect(await s.rejoin.keys()).toContain(entry(3).sessionId);
    });

    it('keeps the hidden game beside the choices about replays', async () => {
      const s = await open();
      const flight = { key: 'flight', best: 31, bestFlyer: 'gull', flyer: 'robber' } as const;
      const replays = {
        key: 'replays',
        saving: false,
        limit: 50,
        look: 'list',
        gone: [gameId(1)],
      } as const;
      await s.settings.put({ ...replays, gone: [...replays.gone] });
      expect(await s.flights.get('flight')).toBeNull();
      await s.flights.put(flight);
      expect(await s.flights.get('flight')).toEqual(flight);
      expect(await s.settings.get('replays')).toEqual(replays);
      // Each sees only its own kind, also in the one place where the browser keeps both.
      expect(await s.flights.all()).toEqual([flight]);
      expect(await s.settings.all()).toEqual([replays]);
      await s.flights.put({ ...flight, best: -1 });
      expect(await s.flights.get('flight')).toBeNull();
      await s.flights.remove('flight');
      expect(await s.settings.get('replays')).toEqual(replays);
    });

    it('keeps a replay packed as bytes', async () => {
      const s = await open();
      const data = {
        gameId: gameId(1),
        hash: 'h',
        format: 'deflate' as const,
        data: new Uint8Array([0, 7, 255]),
      };
      await s.replayData.put(data);
      expect(await s.replayData.get(data.gameId)).toEqual(data);
    });
  });
}

it('keeps entries for the next start of the app', async () => {
  await (await openStorage(parsers)).profile.put(me);
  expect(await (await openStorage(parsers)).profile.get('me')).toEqual(me);
});

it('keeps everything from an app that did not know maps yet', async () => {
  indexedDB = new IDBFactory();
  const old = await openDB('app', 1, {
    upgrade(db) {
      for (const [name, keyPath] of [
        ['profile', 'key'],
        ['records', 'gameId'],
        ['saves', 'key'],
        ['rejoin', 'sessionId'],
      ] as const)
        db.createObjectStore(name, { keyPath });
    },
  });
  const game = gameRecord(1, ['a'.repeat(22), 'b'.repeat(22)]);
  await old.put('profile', me);
  await old.put('records', game);
  old.close();
  const s = await openStorage(parsers);
  expect(s.durable).toBe(true);
  expect(await s.profile.get('me')).toEqual(me);
  expect(await s.records.all()).toEqual([game]);
  expect(await s.maps.all()).toEqual([]);
});

it('falls back to memory when the database is newer than this app', async () => {
  (await openDB('app', 99)).close();
  const s = await openStorage(parsers);
  expect(s.durable).toBe(false);
  await s.profile.put(me);
  expect(await s.profile.get('me')).toEqual(me);
});
