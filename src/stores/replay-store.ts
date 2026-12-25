import { create } from 'zustand';
import type { GameRecord, GameReplay, ReplayLog, SecretId } from '../engine';
import type { AppStorage, ReplayLimit, ReplaySettings, StoredReplay } from '../persistence';
import { buildReplay, computerLevel, describeReplay, type ReplayKeeper } from '../session';
import { useHistoryStore } from './history-store';
import { logOf, matchesRecord, packReplay, unpackReplay, type TextPacker } from './replay-data';

export type { TextPacker } from './replay-data';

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

type Chosen = Partial<Pick<ReplaySettings, 'saving' | 'limit' | 'look'>>;

/** How many thrown away games are remembered. */
const MAX_GONE = 300;
/** How long the game waits for a storage that does not open. */
const PATIENCE_MS = 10_000;

const newestFirst = (a: StoredReplay, b: StoredReplay): number => b.finishedAt - a.finishedAt;
const isFull = (error: unknown): boolean =>
  error instanceof Error && error.name === 'QuotaExceededError';
/** Lets the screen be drawn before a long piece of work. */
const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Whether a game this old stays, beside games finished at these times that count towards the limit. */
const stays = (finishedAt: number, others: readonly number[], limit: ReplayLimit): boolean =>
  limit === null || others.filter((t) => t >= finishedAt).length < limit;

/** The replays on this device (D-096). Works without storage until it is there: what is asked for waits. */
export const useReplayStore = create<ReplayState>((set, get) => {
  let storage: AppStorage | null = null;
  let packer: TextPacker | null = null;
  let gone: SecretId[] = [];
  /** What the player has chosen before the stored settings were read. */
  const chosen: Chosen = {};
  let loaded = (): void => undefined;
  // One change after another, and none before the storage has answered.
  let last: Promise<unknown> = new Promise<void>((resolve) => {
    loaded = resolve;
  });

  const run = <T>(job: () => Promise<T>): Promise<T> => {
    const result = last.then(job);
    last = result.catch(() => undefined);
    return result;
  };
  /** For the session, which must never be kept waiting for ever or see a failure. The work itself stays queued. */
  const forSession = <T>(job: () => Promise<T>, otherwise: T): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const givenUp = new Promise<T>((resolve) => {
      timer = setTimeout(() => {
        if (storage === null) resolve(otherwise);
      }, PATIENCE_MS);
    });
    const result = run(job).catch(() => otherwise);
    return Promise.race([result, givenUp]).finally(() => {
      clearTimeout(timer);
    });
  };

  const find = (gameId: SecretId): StoredReplay | undefined =>
    get().games.find((g) => g.gameId === gameId);
  /** Games against the computer that have just ended: their record may not be in the history yet. */
  const alone = new Set<SecretId>();
  const byComputer = (record: GameRecord): boolean =>
    record.players.some((p) => computerLevel(p.playerId) !== null);
  /**
   * The games that count towards the limit, the newest first. Those against the computer count apart, so that a few
   * evenings alone never push out a game with people.
   */
  const counted = (computer: boolean): StoredReplay[] => {
    const records = useHistoryStore.getState().games.filter(byComputer);
    const ids = new Set([...alone, ...records.map((r) => r.gameId)]);
    return get().games.filter((g) => !g.kept && ids.has(g.gameId) === computer);
  };
  const times = (computer: boolean): number[] => counted(computer).map((g) => g.finishedAt);
  const show = (head: StoredReplay): void => {
    set({
      games: [head, ...get().games.filter((g) => g.gameId !== head.gameId)].sort(newestFirst),
    });
  };
  const hide = (gameId: SecretId): void => {
    set({ games: get().games.filter((g) => g.gameId !== gameId) });
  };

  const saveSettings = async (): Promise<void> => {
    const { saving, limit, look } = get();
    await storage?.settings
      .put({ key: 'replays', saving, limit, look, gone })
      .catch(() => undefined);
  };
  const choose = (by: Chosen): Promise<void> => {
    Object.assign(chosen, by);
    set(by);
    return run(saveSettings);
  };

  /** The head goes first: data without one is tidied away at the next start. */
  const erase = async (gameId: SecretId): Promise<void> => {
    await storage?.replays.remove(gameId).catch(() => undefined);
    await storage?.replayData.remove(gameId).catch(() => undefined);
  };
  /** Takes a game away and remembers that, so that another phone does not bring it back. */
  const discard = async (gameId: SecretId): Promise<void> => {
    hide(gameId);
    gone = [...gone.filter((g) => g !== gameId), gameId].slice(-MAX_GONE);
    await erase(gameId);
  };
  const prune = async (limit: ReplayLimit): Promise<boolean> => {
    if (limit === null) return false;
    const over = [false, true].flatMap((computer) => counted(computer).slice(limit));
    for (const g of over) await discard(g.gameId);
    if (over.length > 0) await saveSettings();
    return over.length > 0;
  };

  const change = (gameId: SecretId, by: (g: StoredReplay) => Partial<StoredReplay>): void => {
    const apply = (): void => {
      set({ games: get().games.map((g) => (g.gameId === gameId ? { ...g, ...by(g) } : g)) });
    };
    const shown = find(gameId) !== undefined;
    apply();
    void run(async () => {
      if (!shown) apply();
      const head = find(gameId);
      if (head !== undefined) await storage?.replays.put(head);
    }).catch(() => undefined);
  };

  const keep = async (log: ReplayLog, record: GameRecord): Promise<void> => {
    const { gameId, finishedAt } = record;
    const { saving, limit } = get();
    if (storage === null || packer === null || !saving) return;
    if (find(gameId) !== undefined || gone.includes(gameId)) return;
    const computer = byComputer(record);
    if (computer) alone.add(gameId);
    if (!stays(finishedAt, times(computer), limit)) return;
    await breathe();
    const game = buildReplay(gameId, log);
    if (game === null || !matchesRecord(game, record)) return;
    const head = describeReplay(game, record);
    await breathe();
    const data = await packReplay(game, packer);
    for (;;) {
      try {
        await storage.replayData.put(data);
        await storage.replays.put(head);
        break;
      } catch (error) {
        await erase(gameId);
        // Only a full phone is worth older games.
        if (!isFull(error)) return;
        // Those against the computer go first, and such a game never costs one with people.
        const older = (list: StoredReplay[]) =>
          list.filter((g) => g.finishedAt < finishedAt).at(-1);
        const oldest = computer
          ? older(counted(true))
          : (counted(true).at(-1) ?? older(counted(false)));
        if (oldest === undefined) {
          set({ full: true });
          return;
        }
        await discard(oldest.gameId);
        await saveSettings();
      }
    }
    show(head);
    set({ full: false });
    await prune(get().limit);
  };

  const read = async (gameId: SecretId): Promise<GameReplay | null> => {
    const stored = await storage?.replayData.get(gameId);
    if (!stored || packer === null) return null;
    return unpackReplay(stored, packer);
  };

  return {
    games: [],
    durable: null,
    full: false,
    saving: true,
    limit: 25,
    look: 'cards',
    watching: null,
    load: async (opened, textPacker) => {
      try {
        const settings = await opened.settings.get('replays');
        const dataKeys = new Set(await opened.replayData.keys());
        const headKeys = new Set(await opened.replays.keys());
        // Half a game, left by an app that was closed while writing.
        const noData = [...headKeys].filter((k) => !dataKeys.has(k));
        const noHead = [...dataKeys].filter((k) => !headKeys.has(k));
        if (noData.length > 0) await opened.replays.remove(...noData).catch(() => undefined);
        if (noHead.length > 0) await opened.replayData.remove(...noHead).catch(() => undefined);
        const games = (await opened.replays.all()).sort(newestFirst);
        storage = opened;
        packer = textPacker;
        gone = settings?.gone ?? [];
        const stored: Chosen =
          settings === null
            ? {}
            : { saving: settings.saving, limit: settings.limit, look: settings.look };
        set({ ...stored, ...chosen, games, durable: opened.durable });
      } catch {
        set({ durable: false });
      } finally {
        loaded();
      }
    },
    watch: (watching) => {
      set({ watching });
    },
    open: (gameId) => run(() => read(gameId)).catch(() => null),
    rename: (gameId, name) => {
      const short = name.trim().slice(0, 40).trim();
      change(gameId, (g) => ({ name: short, kept: g.kept || short !== '' }));
    },
    setKept: (gameId, kept) => {
      change(gameId, () => ({ kept }));
    },
    remove: async (gameId) => {
      const shown = find(gameId);
      hide(gameId);
      const taken = await run(async () => {
        const head = shown ?? find(gameId);
        if (head === undefined) return null;
        const data = (await storage?.replayData.get(gameId).catch(() => null)) ?? null;
        await discard(gameId);
        await saveSettings();
        set({ full: false });
        return { head, data };
      });
      return () => {
        if (taken === null) return;
        const { head, data } = taken;
        show(head);
        void run(async () => {
          gone = gone.filter((g) => g !== gameId);
          try {
            if (data !== null) await storage?.replayData.put(data);
            await storage?.replays.put(head);
          } catch {
            await discard(gameId);
          }
          await saveSettings();
        });
      };
    },
    setSaving: (saving) => {
      void choose({ saving });
    },
    setLook: (look) => {
      void choose({ look });
    },
    tooMany: (limit) =>
      limit === null
        ? 0
        : [false, true].reduce((n, c) => n + Math.max(0, counted(c).length - limit), 0),
    setLimit: (limit) => {
      void choose({ limit });
      return run(async () => {
        if (await prune(limit)) set({ full: false });
      });
    },
    add: (log, record) => forSession(() => keep(log, record), undefined),
    log: (gameId) =>
      forSession(async () => {
        const game = await read(gameId);
        if (game === null) return null;
        await breathe();
        return logOf(game);
      }, null),
    wants: (gameIds) =>
      forSession<SecretId[]>(() => {
        const { saving, limit } = get();
        if (storage === null || !saving) return Promise.resolve([]);
        const at = new Map(useHistoryStore.getState().games.map((r) => [r.gameId, r.finishedAt]));
        // A game without a record here counts as new.
        const when = (id: SecretId): number => at.get(id) ?? Number.MAX_SAFE_INTEGER;
        // Other phones only ever have games with people.
        const taken = times(false);
        const fits = new Set<SecretId>();
        const asked = [...new Set(gameIds)].filter((id) => !find(id) && !gone.includes(id));
        // The newest first: an older one must not take the place of a newer one asked for with it.
        for (const id of [...asked].sort((a, b) => when(b) - when(a))) {
          if (!stays(when(id), taken, limit)) break;
          taken.push(when(id));
          fits.add(id);
        }
        const wanted = asked.filter((id) => fits.has(id));
        return Promise.resolve(wanted);
      }, []),
  };
});
