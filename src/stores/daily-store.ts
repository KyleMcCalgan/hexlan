import { create } from 'zustand';
import type { SecretId } from '../engine';
import type { AppStorage } from '../persistence';

interface DailyState {
  /** The games on the daily island by date, in the order they were started. */
  days: Readonly<Record<string, readonly SecretId[]>>;
  load: (storage: AppStorage) => Promise<void>;
  /** Another try at the island of this date has begun. */
  began: (date: string, gameId: SecretId) => void;
}

const keyOf = (date: string) => `daily:${date}`;
const both = (a: readonly SecretId[], b: readonly SecretId[]) => [...new Set([...a, ...b])];

/** Which games were a try at which daily island (D-127). If it cannot be kept, it lasts until the app closes. */
export const useDailyStore = create<DailyState>((set, get) => {
  let storage: AppStorage | null = null;
  const save = async (date: string) => {
    if (storage === null) return;
    try {
      // Another window of the app may have begun one meanwhile.
      const saved = await storage.daily.get(keyOf(date));
      const games = both(saved?.games ?? [], get().days[date] ?? []);
      set({ days: { ...get().days, [date]: games } });
      await storage.daily.put({ key: keyOf(date), games });
    } catch {
      // It lasts until the app closes.
    }
  };
  return {
    days: {},
    load: async (opened) => {
      try {
        const saved = await opened.daily.all();
        storage = opened;
        const early = get().days;
        const days: Record<string, readonly SecretId[]> = { ...early };
        for (const { key, games } of saved) {
          const date = key.slice(keyOf('').length);
          days[date] = both(games, early[date] ?? []);
        }
        set({ days });
        await Promise.all(Object.keys(early).map(save));
      } catch {
        // Nothing is written over entries that could not be read.
      }
    },
    began: (date, gameId) => {
      const { days } = get();
      set({ days: { ...days, [date]: both(days[date] ?? [], [gameId]) } });
      void save(date);
    },
  };
});
