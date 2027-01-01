import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STANDARD_HEXES } from '../../src/engine';
import { memoryStorage, type AppStorage } from '../../src/persistence';
import type { MapDraft } from '../../src/stores';
import { parsers } from '../kit/storage-kit';

const draft: MapDraft = {
  name: 'Two bays',
  author: 'Ann',
  tags: ['small'],
  tiles: [...STANDARD_HEXES],
  ports: ['e2,0E'],
};

describe('the maps on this device', () => {
  let storage: AppStorage;
  let n = 0;
  async function openApp() {
    vi.resetModules();
    const { useMapStore } = await import('../../src/stores');
    await useMapStore.getState().load(
      storage,
      () => String((n += 1)).padStart(22, 'm'),
      () => (n += 1),
    );
    return useMapStore;
  }
  const stored = async () => (await storage.maps.all()).map((m) => [m.map.name, m.received]);
  beforeEach(() => {
    storage = memoryStorage(parsers);
  });

  it('saves, changes, copies and removes a map, and has it back after a restart', async () => {
    const app = await openApp();
    const id = app.getState().save(draft);
    expect(app.getState().save({ ...draft, name: 'Three bays' }, id)).toBe(id);
    app.getState().setFavourite(id, true);
    const other = app.getState().copy(id, 'Copy');
    expect(other).not.toBe(id);
    const again = await openApp();
    expect(again.getState().maps.find((m) => m.id === id)).toMatchObject({
      favourite: true,
      map: { name: 'Three bays', tags: ['small'] },
    });
    const undo = again.getState().remove(id);
    expect(await stored()).toEqual([['Copy', false]]);
    undo();
    expect(await stored()).toHaveLength(2);
  });

  it('keeps the map of another player once, and never touches the one that is here', async () => {
    const app = await openApp();
    const map = { ...draft, id: 'x'.repeat(22) };
    expect(app.getState().keep(map)).toBe(true);
    expect(app.getState().keep({ ...map, name: 'Renamed' })).toBe(false);
    const changed = { ...map, ports: [] };
    expect(app.getState().keep(changed)).toBe(true);
    expect(await stored()).toEqual([
      ['Two bays', true],
      ['Two bays', true],
    ]);
    expect((await storage.maps.get(map.id))?.map).toEqual(map);
  });

  it('keeps the fog of a map, and takes the same land in other fog for another map (D-129)', async () => {
    const app = await openApp();
    const id = app.getState().save({ ...draft, fog: { tiles: true } });
    const again = await openApp();
    const map = again.getState().maps.find((m) => m.id === id)?.map;
    if (map === undefined) throw new Error('no map');
    expect(map.fog).toEqual({ tiles: true });
    expect(again.getState().keep(map)).toBe(false);
    expect(again.getState().keep({ ...map, fog: { tiles: true, numbers: true } })).toBe(true);
    expect(again.getState().maps).toHaveLength(2);
  });
});
