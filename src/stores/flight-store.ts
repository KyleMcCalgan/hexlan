import { create } from 'zustand';
import type { AppStorage, Flight, Flyer } from '../persistence';

export type { Flyer } from '../persistence';

interface FlightState {
  /** The best score of the hidden game on this phone (D-123); 0 until the first run. */
  best: number;
  /** Who flew it: the picture of the badge. */
  bestFlyer: Flyer;
  /** Who flies next. */
  flyer: Flyer;
  /** Reads what the device has. A better run from before that is kept. */
  load: (storage: AppStorage) => Promise<void>;
  choose: (flyer: Flyer) => void;
  /** A run has ended with this score. */
  landed: (score: number) => void;
}

/** The hidden game's own small memory. If it cannot be kept, it lasts until the app closes. */
export const useFlightStore = create<FlightState>((set, get) => {
  let storage: AppStorage | null = null;
  let chosen = false;
  const keepBetter = (saved: Flight | null) => {
    if (saved !== null && saved.best >= get().best)
      set({ best: saved.best, bestFlyer: saved.bestFlyer });
  };
  const save = async () => {
    if (storage === null) return;
    try {
      // Another window of the app may have flown further meanwhile.
      keepBetter(await storage.flights.get('flight'));
      const { best, bestFlyer, flyer } = get();
      await storage.flights.put({ key: 'flight', best, bestFlyer, flyer });
    } catch {
      // It lasts until the app closes.
    }
  };
  return {
    best: 0,
    bestFlyer: 'sheep',
    flyer: 'sheep',
    load: async (opened) => {
      try {
        const saved = await opened.flights.get('flight');
        storage = opened;
        const early = get().best > (saved?.best ?? 0);
        keepBetter(saved);
        if (saved !== null && !chosen) set({ flyer: saved.flyer });
        if (chosen || early) void save();
      } catch {
        // Nothing is written over an entry that could not be read.
      }
    },
    choose: (flyer) => {
      chosen = true;
      set({ flyer });
      void save();
    },
    landed: (score) => {
      if (score <= get().best) return;
      set({ best: score, bestFlyer: get().flyer });
      void save();
    },
  };
});
