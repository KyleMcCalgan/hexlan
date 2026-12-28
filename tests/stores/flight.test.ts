import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage, type AppStorage, type Flight } from '../../src/persistence';
import { pid } from '../kit/record-kit';
import { parsers } from '../kit/storage-kit';

/** The store of an app that has just been opened. */
async function openStore() {
  vi.resetModules();
  return (await import('../../src/stores')).useFlightStore;
}
const settle = () =>
  new Promise((done) => {
    setTimeout(done, 0);
  });
const flight = (over: Partial<Flight> = {}): Flight => ({
  key: 'flight',
  best: 20,
  bestFlyer: 'gull',
  flyer: 'robber',
  ...over,
});

describe('the memory of the hidden game', () => {
  let storage: AppStorage;
  beforeEach(() => {
    storage = memoryStorage(parsers);
  });
  const stored = async () => {
    await settle();
    return storage.flights.get('flight');
  };

  it('starts with nothing, and writes nothing by itself', async () => {
    const store = await openStore();
    await store.getState().load(storage);
    expect(store.getState()).toMatchObject({ best: 0, bestFlyer: 'sheep', flyer: 'sheep' });
    expect(await stored()).toBeNull();
  });

  it('brings the best run and the last choice back', async () => {
    const first = await openStore();
    await first.getState().load(storage);
    first.getState().choose('gull');
    first.getState().landed(12);
    first.getState().choose('robber');
    expect(await stored()).toEqual(flight({ best: 12 }));
    const second = await openStore();
    await second.getState().load(storage);
    expect(second.getState()).toMatchObject({ best: 12, bestFlyer: 'gull', flyer: 'robber' });
  });

  it('only a better run counts, and it is by whoever flew it', async () => {
    await storage.flights.put(flight());
    const store = await openStore();
    await store.getState().load(storage);
    store.getState().landed(19);
    store.getState().landed(20);
    expect(await stored()).toEqual(flight());
    store.getState().landed(21);
    expect(await stored()).toEqual(flight({ best: 21, bestFlyer: 'robber' }));
  });

  it('keeps a better run from before the storage was open, and the choice of last time', async () => {
    await storage.flights.put(flight());
    const store = await openStore();
    store.getState().landed(25);
    await store.getState().load(storage);
    expect(await stored()).toEqual(flight({ best: 25, bestFlyer: 'sheep' }));
    expect(store.getState().flyer).toBe('robber');
  });

  it('a worse run from before does not replace the best one', async () => {
    await storage.flights.put(flight());
    const store = await openStore();
    store.getState().landed(5);
    await store.getState().load(storage);
    expect(store.getState()).toMatchObject({ best: 20, bestFlyer: 'gull' });
    expect(await stored()).toEqual(flight());
  });

  it('a choice from before the storage was open is newer', async () => {
    await storage.flights.put(flight());
    const store = await openStore();
    store.getState().choose('sheep');
    await store.getState().load(storage);
    expect(store.getState()).toMatchObject({ best: 20, bestFlyer: 'gull', flyer: 'sheep' });
    expect(await stored()).toEqual(flight({ flyer: 'sheep' }));
  });

  it('never replaces a better run of another window', async () => {
    const store = await openStore();
    await store.getState().load(storage);
    await storage.flights.put(flight({ best: 60 }));
    store.getState().landed(15);
    expect(await stored()).toEqual(flight({ best: 60, flyer: 'sheep' }));
    expect(store.getState().best).toBe(60);
  });

  it('plays on when the storage cannot be read, and leaves it alone', async () => {
    const no = () => Promise.reject(new Error('no disk'));
    const put = vi.fn(no);
    const store = await openStore();
    store.getState().landed(11);
    const flights = { get: no, all: no, keys: no, put, remove: no };
    await store.getState().load({ ...storage, flights });
    store.getState().choose('gull');
    store.getState().landed(12);
    await settle();
    expect(store.getState()).toMatchObject({ best: 12, bestFlyer: 'gull' });
    expect(put).not.toHaveBeenCalled();
  });

  it('plays on when nothing can be written', async () => {
    const store = await openStore();
    const put = vi.fn(() => Promise.reject(new Error('full')));
    await store.getState().load({ ...storage, flights: { ...storage.flights, put } });
    store.getState().landed(12);
    await settle();
    expect(put).toHaveBeenCalledOnce();
    expect(store.getState().best).toBe(12);
  });

  it('starts anew from an entry that is not valid', async () => {
    await storage.flights.put(flight({ best: 2.5 }));
    const store = await openStore();
    await store.getState().load(storage);
    expect(store.getState()).toMatchObject({ best: 0, flyer: 'sheep' });
    store.getState().landed(3);
    expect(await stored()).toMatchObject({ best: 3, bestFlyer: 'sheep' });
  });

  it('belongs to the phone: it stays when the player takes another id', async () => {
    await storage.flights.put(flight());
    vi.resetModules();
    const app = await import('../../src/stores');
    await app.connectBadges(() => import('../../src/badges'));
    await app.connectDevice(storage, () => pid('n'));
    app.useProfileStore.getState().setPlayerId(pid('m'));
    const { shelf } = app.useBadgeStore.getState();
    expect(shelf?.find((b) => b.id === 'when-sheep-fly')).toMatchObject({ grade: 1 });
    expect(await stored()).toEqual(flight());
  });
});
