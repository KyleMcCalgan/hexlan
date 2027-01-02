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
  /** The key of every entry, valid or not, in order. Reads no entry. */
  keys(): Promise<string[]>;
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
  /** The computer opponent chosen last, and how fast it moves. Missing until the player has chosen. */
  opponent: z.enum(['relaxed', 'sharp']).optional(),
  pace: z.enum(['normal', 'fast']).optional(),
  /** The badges chosen to show beside the name (D-111). Missing while the app chooses. */
  badges: z.array(z.string().max(32)).max(3).optional(),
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

const seat = z.enum(['s0', 's1', 's2', 's3']);
const place = z.string().max(16);

/**
 * What the list shows of a replay, and what this player has done with it (D-096). The replay itself is a
 * `StoredReplayData` under the same id, so that a long list opens without reading every game.
 */
export const storedReplaySchema = z.strictObject({
  gameId: id,
  /** Given by the player; empty until then. */
  name: z.string().max(40),
  /** Kept for good: it does not count and is never pushed out. */
  kept: z.boolean(),
  finishedAt: time,
  durationMs: time,
  turns: time,
  moves: time,
  winner: seat,
  /** In turn order. */
  players: z
    .array(
      z.strictObject({
        seat,
        name: z.string().max(80),
        colour: z.enum(['c1', 'c2', 'c3', 'c4']),
        paint: z.string().regex(/^#[0-9a-f]{6}$/),
        points: time,
      }),
    )
    .min(2)
    .max(4),
  /** The name of a drawn map; null for the usual island. */
  map: z.string().max(80).nullable(),
  /** The board as it stood at the end, for a small picture. */
  picture: z.strictObject({
    hexes: z.array(z.tuple([place, z.string().max(16)])).max(100),
    /** With the Seas rules: the sea that is part of the board, and the ships. */
    sea: z.array(place).max(100).optional(),
    ships: z
      .array(z.tuple([place, seat]))
      .max(400)
      .optional(),
    harbours: z.array(place).max(60),
    roads: z.array(z.tuple([place, seat])).max(400),
    buildings: z.array(z.tuple([place, seat, z.enum(['settlement', 'city'])])).max(400),
  }),
});
export type StoredReplay = z.infer<typeof storedReplaySchema>;

/** The replay itself: JSON text, packed where the browser can. */
export const storedReplayDataSchema = z.strictObject({
  gameId: id,
  /** Of the text before it was packed. */
  hash: z.string().min(1).max(64),
  format: z.enum(['text', 'deflate']),
  data: z.union([z.string().max(20_000_000), z.instanceof(Uint8Array)]),
});
export type StoredReplayData = z.infer<typeof storedReplayDataSchema>;

export const REPLAY_LIMITS = [10, 25, 50, null] as const;
export type ReplayLimit = (typeof REPLAY_LIMITS)[number];

/** What this player has chosen about replays. There is one entry, under the key `replays`. */
export const replaySettingsSchema = z.strictObject({
  key: z.literal('replays'),
  saving: z.boolean(),
  /** How many games that are not kept for good; null for all. */
  limit: z.union([z.literal(10), z.literal(25), z.literal(50), z.null()]),
  look: z.enum(['cards', 'list']),
  /** Games thrown away or pushed out, newest last, so that another phone does not bring them back. */
  gone: z.array(id).max(300),
});
export type ReplaySettings = z.infer<typeof replaySettingsSchema>;

export const FLYERS = ['sheep', 'gull', 'robber'] as const;
export type Flyer = (typeof FLYERS)[number];

/** What this player has reached in the hidden game (D-123). One entry, under the key `flight`, beside the settings. */
export const flightSchema = z.strictObject({
  key: z.literal('flight'),
  best: z.number().int().min(0),
  /** Who flew the best run, and who was chosen last. */
  bestFlyer: z.enum(FLYERS),
  flyer: z.enum(FLYERS),
});
export type Flight = z.infer<typeof flightSchema>;

const MAX_TRIES = 999;

/**
 * The games played on the daily island of one day, in the order they were started. How they ended is in their
 * records. One entry a day, under the key `daily:<date>`, beside the settings.
 */
export const dailyGamesSchema = z.strictObject({
  key: z.string().regex(/^daily:\d{4}-\d{2}-\d{2}$/),
  games: z.array(id).min(1).max(MAX_TRIES),
});
export type DailyGames = z.infer<typeof dailyGamesSchema>;

export interface AppStorage {
  /** False when nothing outlives the app: private browsing, or a browser that refuses. */
  readonly durable: boolean;
  readonly profile: Collection<Profile>;
  readonly records: Collection<GameRecord>;
  readonly saves: Collection<StoredSave>;
  readonly rejoin: Collection<RejoinEntry>;
  readonly maps: Collection<StoredMap>;
  readonly replays: Collection<StoredReplay>;
  readonly replayData: Collection<StoredReplayData>;
  readonly settings: Collection<ReplaySettings>;
  readonly flights: Collection<Flight>;
  readonly daily: Collection<DailyGames>;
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
/** 2: `maps` (D-084). 3: `replays`, `replayData` and `settings` (D-096). */
const DB_VERSION = 3;
const STORES = {
  profile: 'key',
  records: 'gameId',
  saves: 'key',
  rejoin: 'sessionId',
  maps: 'id',
  replays: 'gameId',
  replayData: 'gameId',
  settings: 'key',
} as const;
type StoreName = keyof typeof STORES;

function indexedCollection<T>(db: IDBPDatabase, store: StoreName, parse: Parse<T>): Collection<T> {
  return {
    get: async (key) => parse(await db.get(store, key)),
    all: async () => (await db.getAll(store)).map(parse).filter((v): v is Awaited<T> => v !== null),
    keys: async () => (await db.getAllKeys(store)).map(String),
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
  // Copies, as the browser's database makes them: packed replays are bytes, which JSON cannot hold.
  const entries = new Map<string, unknown>();
  const read = (value: unknown): T | null =>
    value === undefined ? null : parse(structuredClone(value));
  return {
    get: (key) => Promise.resolve(read(entries.get(key))),
    all: () =>
      Promise.resolve(
        [...entries.keys()]
          .sort()
          .map((k) => read(entries.get(k)))
          .filter((v): v is T => v !== null),
      ),
    keys: () => Promise.resolve([...entries.keys()].sort()),
    put: (...values) => {
      for (const v of values)
        entries.set(String((v as Record<string, unknown>)[STORES[store]]), structuredClone(v));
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
    replays: memoryCollection('replays', parser(storedReplaySchema)),
    replayData: memoryCollection('replayData', parser(storedReplayDataSchema)),
    settings: memoryCollection('settings', parser(replaySettingsSchema)),
    flights: memoryCollection('settings', parser(flightSchema)),
    daily: memoryCollection('settings', parser(dailyGamesSchema)),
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
      replays: indexedCollection(db, 'replays', parser(storedReplaySchema)),
      replayData: indexedCollection(db, 'replayData', parser(storedReplayDataSchema)),
      settings: indexedCollection(db, 'settings', parser(replaySettingsSchema)),
      flights: indexedCollection(db, 'settings', parser(flightSchema)),
      daily: indexedCollection(db, 'settings', parser(dailyGamesSchema)),
    };
  } catch {
    return memoryStorage(parsers);
  }
}
