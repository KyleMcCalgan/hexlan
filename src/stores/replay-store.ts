import { create } from 'zustand';
import type { GameReplay, SecretId } from '../engine';
import type { AppStorage, ReplayLimit, ReplaySettings, StoredReplay } from '../persistence';
import { gameReplaySchema, type ReplayKeeper } from '../session';

/** Packs text into bytes and back. Null when this browser cannot: then the text is stored as it is. */
export interface TextPacker {
  pack(text: string): Promise<Uint8Array | null>;
  unpack(bytes: Uint8Array): Promise<string | null>;
}

interface ReplayState extends ReplayKeeper {
  /** Every replay on this device, the newest game first. */
  games: readonly StoredReplay[];
  /** False when they are gone once the app closes. Null until the storage has answered. */
  durable: boolean | null;
  /** The last finished game did not fit on this phone, not even after the oldest ones had made room. */
  full: boolean;
  saving: boolean;
  limit: ReplayLimit;
  look: ReplaySettings['look'];
  /** The game open on the watching screen. */
  watching: SecretId | null;
  load: (storage: AppStorage, packer: TextPacker) => Promise<void>;
  /** Opens a game on the watching screen; the screen itself is the caller's to change. */
  watch: (gameId: SecretId) => void;
  /** Reads a whole replay. Null when it is damaged or not here. */
  open: (gameId: SecretId) => Promise<GameReplay | null>;
  /** A game that gets a name is kept for good as well. An empty name takes the name away again. */
  rename: (gameId: SecretId, name: string) => void;
  /** Letting go of a kept game deletes nothing: it counts again from the next finished game on. */
  setKept: (gameId: SecretId, kept: boolean) => void;
  /** Deletes a replay, and gives the way to have it back. */
  remove: (gameId: SecretId) => Promise<() => void>;
  setSaving: (saving: boolean) => void;
  setLook: (look: ReplaySettings['look']) => void;
  /** How many games would go with this limit. */
  tooMany: (limit: ReplayLimit) => number;
  /** Sets the limit, and deletes the oldest games beyond it. */
  setLimit: (limit: ReplayLimit) => Promise<void>;
}

const newestFirst = (a: StoredReplay, b: StoredReplay): number => b.finishedAt - a.finishedAt;

/** The replays on this device (D-096). Foundation only: reads what is stored; saving is still to come. */
export const useReplayStore = create<ReplayState>((set, get) => {
  let storage: AppStorage | null = null;
  const change = (gameId: SecretId, by: Partial<StoredReplay>): void => {
    set({ games: get().games.map((g) => (g.gameId === gameId ? { ...g, ...by } : g)) });
  };
  return {
    games: [],
    durable: null,
    full: false,
    saving: true,
    limit: 25,
    look: 'cards',
    watching: null,
    load: async (opened) => {
      storage = opened;
      set({ games: (await opened.replays.all()).sort(newestFirst), durable: opened.durable });
    },
    watch: (watching) => {
      set({ watching });
    },
    open: async (gameId) => {
      const stored = await storage?.replayData.get(gameId);
      if (stored === null || stored === undefined || typeof stored.data !== 'string') return null;
      const r = gameReplaySchema.safeParse(JSON.parse(stored.data));
      return r.success ? r.data : null;
    },
    rename: (gameId, name) => {
      change(gameId, { name, ...(name === '' ? {} : { kept: true }) });
    },
    setKept: (gameId, kept) => {
      change(gameId, { kept });
    },
    remove: (gameId) => {
      const before = get().games;
      set({ games: before.filter((g) => g.gameId !== gameId) });
      return Promise.resolve(() => {
        set({ games: before });
      });
    },
    setSaving: (saving) => {
      set({ saving });
    },
    setLook: (look) => {
      set({ look });
    },
    tooMany: (limit) =>
      limit === null ? 0 : Math.max(0, get().games.filter((g) => !g.kept).length - limit),
    setLimit: (limit) => {
      set({ limit });
      return Promise.resolve();
    },
    add: () => Promise.resolve(),
    log: () => Promise.resolve(null),
    wants: () => Promise.resolve([]),
  };
});
