import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { memoryStorage, openStorage, type Profile } from '../../src/persistence';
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
      await s.rejoin.remove(entry(1).sessionId, entry(2).sessionId);
      expect(await s.rejoin.all()).toEqual([]);
    });

    it('skips an entry that is not valid', async () => {
      const s = await open();
      await s.rejoin.put({ ...entry(3), seat: 'x' as 's1' }, entry(4));
      expect(await s.rejoin.all()).toEqual([entry(4)]);
      expect(await s.rejoin.get(entry(3).sessionId)).toBeNull();
    });
  });
}

it('keeps entries for the next start of the app', async () => {
  await (await openStorage(parsers)).profile.put(me);
  expect(await (await openStorage(parsers)).profile.get('me')).toEqual(me);
});

it('falls back to memory when the database is newer than this app', async () => {
  (await openDB('app', 99)).close();
  const s = await openStorage(parsers);
  expect(s.durable).toBe(false);
  await s.profile.put(me);
  expect(await s.profile.get('me')).toEqual(me);
});
