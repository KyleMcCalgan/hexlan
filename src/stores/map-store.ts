import { create } from 'zustand';
import type { GameMap, SecretId } from '../engine';
import type { AppStorage, StoredMap } from '../persistence';
import { fogOfMap } from '../session';

/** What the editor hands over: everything of a map but its id, which stays when a map is changed. */
export type MapDraft = Omit<GameMap, 'id'>;

interface MapState {
  /** The maps this device keeps, in no particular order. */
  maps: readonly StoredMap[];
  /** False when they are gone once the app closes. Null until the storage has answered. */
  durable: boolean | null;
  /** The map open in the editor; null for a new one. */
  editing: string | null;
  setEditing: (id: string | null) => void;
  load: (storage: AppStorage, newId: () => SecretId, now: () => number) => Promise<void>;
  /** Stores a new map, or a changed one under its id. Gives the id back. */
  save: (draft: MapDraft, id?: string) => string;
  /** Keeps the map of a game with somebody else. False when it is here already, just the same. */
  keep: (map: GameMap) => boolean;
  /** A second map with the same shape. Null when the first is gone. */
  copy: (id: string, name: string) => string | null;
  setFavourite: (id: string, favourite: boolean) => void;
  /** Takes a map out, and gives the way to have it back. */
  remove: (id: string) => () => void;
}

const sameMap = (a: GameMap, b: GameMap): boolean =>
  a.tiles.join() === b.tiles.join() &&
  a.ports.join() === b.ports.join() &&
  fogOfMap(a).join() === fogOfMap(b).join() &&
  a.fog?.tiles === b.fog?.tiles &&
  a.fog?.numbers === b.fog?.numbers;

/** The maps on this device (D-084). Works without storage until the app closes. */
export const useMapStore = create<MapState>((set, get) => {
  let storage: AppStorage | null = null;
  let newId: () => SecretId = () => '';
  let now: () => number = () => 0;

  const put = (entry: StoredMap): void => {
    set({ maps: [...get().maps.filter((m) => m.id !== entry.id), entry] });
    storage?.maps.put(entry).catch(() => {
      set({ durable: false });
    });
  };
  const add = (map: GameMap, received: boolean): string => {
    const at = now();
    put({ id: map.id, map, favourite: false, received, createdAt: at, updatedAt: at });
    return map.id;
  };

  return {
    maps: [],
    durable: null,
    editing: null,
    setEditing: (editing) => {
      set({ editing });
    },
    load: async (opened, makeId, clock) => {
      newId = makeId;
      now = clock;
      try {
        const stored = await opened.maps.all();
        const early = get().maps.filter((m) => !stored.some((s) => s.id === m.id));
        storage = opened;
        set({ maps: [...stored, ...early], durable: opened.durable });
        if (early.length > 0) await opened.maps.put(...early);
      } catch {
        set({ durable: false });
      }
    },
    save: (draft, id) => {
      const old = get().maps.find((m) => m.id === id);
      if (old === undefined) return add({ ...draft, id: newId() }, false);
      put({ ...old, map: { ...draft, id: old.id }, updatedAt: now() });
      return old.id;
    },
    keep: (map) => {
      const own = get().maps.find((m) => m.id === map.id);
      if (own !== undefined && sameMap(own.map, map)) return false;
      // The same map in another state: the one here may be this player's own work, so both stay.
      add(own === undefined ? map : { ...map, id: newId() }, true);
      return true;
    },
    copy: (id, name) => {
      const old = get().maps.find((m) => m.id === id);
      return old === undefined ? null : add({ ...old.map, id: newId(), name }, false);
    },
    setFavourite: (id, favourite) => {
      const old = get().maps.find((m) => m.id === id);
      if (old !== undefined) put({ ...old, favourite });
    },
    remove: (id) => {
      const old = get().maps.find((m) => m.id === id);
      set({ maps: get().maps.filter((m) => m.id !== id) });
      storage?.maps.remove(id).catch(() => undefined);
      return () => {
        if (old !== undefined) put(old);
      };
    },
  };
});
