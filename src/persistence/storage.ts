import { openDB, type IDBPDatabase } from 'idb';
import { z } from 'zod';
import type { GameMap, GameRecord } from '../engine';

/**
 * What this device remembers (docs/08-storage-and-data/persistence-overview.md): one IndexedDB
 * database with a few small collections. Everything read is checked again; an entry that is not
 * valid is skipped and left where it is, never a crash.
 */
export interface Collection<T> {
  get(key: string): Promise<T | null>;
  /** Every valid entry, in key order. */
  all(): Promise<T[]>;
  /** Adds or replaces entries, all or none. */
  put(...values: T[]): Promise<void>;
  remove(...keys: string[]): Promise<void>;
}

const id = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/);
const time = z.number().int().min(0);

/** The player on this device (D-081). There is one entry, under the key `me`. */
export const profileSchema = z.strictObject({
  key: z.literal('me'),
  /** Random, made once. It stays when the name changes. */
  playerId: id,
  /** Empty until the player has typed one. */
  name: z.string().max(80),
  /** The colour chosen before D-090, one of four. Only read, to turn it into a `paint`. */
  colour: z.enum(['c1', 'c2', 'c3', 'c4']).nullable(),
  /** The colour chosen last, `#rrggbb`. Missing until the player has chosen one. */
  paint: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
});
export type Profile = z.infer<typeof profileSchema>;

/** One of the two slots of an unfinished game: writing one never touches the other (D-082). */
export const storedSaveSchema = z.strictObject({
  /** `<gameId>:A` or `<gameId>:B`. */
  key: z.string().max(80),
  gameId: id,
  savedAt: time,
  stateVersion: z.number().int().min(0),
  /** The saved game as JSON text, and the hash of that text. */
  payload: z.string().max(2_000_000),
  hash: z.string().min(1).max(64),
});
export type StoredSave = z.infer<typeof storedSaveSchema>;

/** What a player needs to take their seat back after their app was closed. */
export const rejoinEntrySchema = z.strictObject({
  sessionId: id,
  seat: z.enum(['s0', 's1', 's2', 's3']),
  seatToken: id,
  hostName: z.string().max(80),
  savedAt: time,
});
export type RejoinEntry = z.infer<typeof rejoinEntrySchema>;

/** One of the maps this device keeps (D-084): what this player has noted about it, around the map itself. */
export interface StoredMap {
  id: string;
  map: GameMap;
  favourite: boolean;
  /** Kept from a game with somebody else. */
  received: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppStorage {
  /** False when nothing outlives the app: private browsing, or a browser that refuses. */
  readonly durable: boolean;
  readonly profile: Collection<Profile>;
  readonly records: Collection<GameRecord>;
  readonly saves: Collection<StoredSave>;
  readonly rejoin: Collection<RejoinEntry>;
  readonly maps: Collection<StoredMap>;
}

type Parse<T> = (value: unknown) => T | null;
/** These schemas belong to the engine, which this module knows by type only; `src/app` hands them in. */
export interface StorageParsers {
  record: Parse<GameRecord>;
  map: Parse<GameMap>;
}

const parser =
  <T>(schema: z.ZodType<T>): Parse<T> =>
  (value) => {
    const r = schema.safeParse(value);
    return r.success ? r.data : null;
  };

function mapParser(map: Parse<GameMap>): Parse<StoredMap> {
  const around = z.strictObject({
    id,
    map: z.unknown(),
    favourite: z.boolean(),
    received: z.boolean(),
    createdAt: time,
    updatedAt: time,
  });
  return (value) => {
    const r = around.safeParse(value);
    const inner = r.success ? map(r.data.map) : null;
    return r.success && inner?.id === r.data.id ? { ...r.data, map: inner } : null;
  };
}

const DB_NAME = 'app';
/** 2: `maps` (D-084). */
const DB_VERSION = 2;
const STORES = {
  profile: 'key',
  records: 'gameId',
  saves: 'key',
  rejoin: 'sessionId',
  maps: 'id',
} as const;
type StoreName = keyof typeof STORES;

function indexedCollection<T>(db: IDBPDatabase, store: StoreName, parse: Parse<T>): Collection<T> {
  return {
    get: async (key) => parse(await db.get(store, key)),
    all: async () => (await db.getAll(store)).map(parse).filter((v): v is Awaited<T> => v !== null),
    put: async (...values) => {
      const tx = db.transaction(store, 'readwrite');
      await Promise.all([...values.map((v) => tx.store.put(v)), tx.done]);
    },
    remove: async (...keys) => {
      const tx = db.transaction(store, 'readwrite');
      await Promise.all([...keys.map((k) => tx.store.delete(k)), tx.done]);
    },
  };
}

function memoryCollection<T extends object>(store: StoreName, parse: Parse<T>): Collection<T> {
  const entries = new Map<string, string>();
  const read = (text: string | undefined): T | null =>
    text === undefined ? null : parse(JSON.parse(text));
  return {
    get: (key) => Promise.resolve(read(entries.get(key))),
    all: () =>
      Promise.resolve(
        [...entries.keys()]
          .sort()
          .map((k) => read(entries.get(k)))
          .filter((v): v is T => v !== null),
      ),
    put: (...values) => {
      for (const v of values)
        entries.set(String((v as Record<string, unknown>)[STORES[store]]), JSON.stringify(v));
      return Promise.resolve();
    },
    remove: (...keys) => {
      for (const k of keys) entries.delete(k);
      return Promise.resolve();
    },
  };
}

/** For tests, and for a browser that has no storage to give: the same behaviour until the app closes. */
export function memoryStorage(parsers: StorageParsers): AppStorage {
  return {
    durable: false,
    profile: memoryCollection('profile', parser(profileSchema)),
    records: memoryCollection('records', parsers.record),
    saves: memoryCollection('saves', parser(storedSaveSchema)),
    rejoin: memoryCollection('rejoin', parser(rejoinEntrySchema)),
    maps: memoryCollection('maps', mapParser(parsers.map)),
  };
}

/** Opens the device's storage. Never throws: without IndexedDB it falls back to memory. */
export async function openStorage(parsers: StorageParsers): Promise<AppStorage> {
  try {
    const db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        // Only what is missing: what an older version of the app has stored stays.
        for (const [name, keyPath] of Object.entries(STORES))
          if (!database.objectStoreNames.contains(name))
            database.createObjectStore(name, { keyPath });
      },
      blocking(_current, _next, event) {
        // A newer app in another window wants to change the database: let it.
        (event.target as IDBDatabase | null)?.close();
      },
    });
    return {
      durable: true,
      profile: indexedCollection(db, 'profile', parser(profileSchema)),
      records: indexedCollection(db, 'records', parsers.record),
      saves: indexedCollection(db, 'saves', parser(storedSaveSchema)),
      rejoin: indexedCollection(db, 'rejoin', parser(rejoinEntrySchema)),
      maps: indexedCollection(db, 'maps', mapParser(parsers.map)),
    };
  } catch {
    return memoryStorage(parsers);
  }
}
