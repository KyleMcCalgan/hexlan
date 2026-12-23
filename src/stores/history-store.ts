import { create } from 'zustand';
import type { GameRecord } from '../engine';
import type { AppStorage } from '../persistence';
import type { GameHistory } from '../session';

interface HistoryState extends GameHistory {
  /** Every finished game this device knows, in no particular order. */
  games: readonly GameRecord[];
  /** False when the games are gone once the app closes. Null until the storage has answered. */
  durable: boolean | null;
  /** Reads what the device has. Games added before that are kept too. */
  load: (storage: AppStorage) => Promise<void>;
}

/** The finished games (D-081). A game that is already there is never replaced. */
export const useHistoryStore = create<HistoryState>((set, get) => {
  let storage: AppStorage | null = null;
  const store = async (records: readonly GameRecord[]): Promise<void> => {
    if (storage === null) return;
    const { records: kept } = storage;
    const known = await Promise.all(records.map((r) => kept.get(r.gameId)));
    // Another window of the app may have added some meanwhile.
    await kept.put(...records.filter((_, i) => known[i] === null));
  };
  return {
    games: [],
    durable: null,
    load: async (opened) => {
      try {
        const games = await opened.records.all();
        const ids = new Set(games.map((r) => r.gameId));
        const early = get().games.filter((r) => !ids.has(r.gameId));
        storage = opened;
        set({ games: [...games, ...early], durable: opened.durable });
        await store(early);
      } catch {
        set({ durable: false });
      }
    },
    list: () => Promise.resolve([...get().games]),
    add: async (records) => {
      const { games } = get();
      const ids = new Set(games.map((r) => r.gameId));
      const fresh = records.filter((r) => {
        const known = ids.has(r.gameId);
        ids.add(r.gameId);
        return !known;
      });
      if (fresh.length === 0) return;
      set({ games: [...games, ...fresh] });
      try {
        await store(fresh);
      } catch {
        set({ durable: false });
      }
    },
  };
});
