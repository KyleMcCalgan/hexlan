import { z } from 'zod';
import {
  MAX_MOVES,
  RULES_VERSION,
  badgeLogSchema,
  gameStateSchema,
  hashState,
  moveSchema,
  replaySetupSchema,
  secretIdSchema,
  seatIdSchema,
  statsLogSchema,
  totalVp,
  publicVp,
  type ColourId,
  type SecretId,
} from '../engine';
import type { BotLevel } from '../bot';
import { computerLevel } from './computer';
import { timesLogSchema } from './turn-times';
import { isOccupied, lobbyStateSchema, paintOf } from '../protocol';
import type { AppStorage, StoredSave } from '../persistence';

/**
 * An unfinished game on the host's device (docs/08-storage-and-data/saved-game-format.md, D-082). It holds all hands,
 * the deck, the dice to come and every seat token: it is never sent to anybody.
 */
export const SAVE_FORMAT_VERSION = 4;
/**
 * 1 had no `log`: such a game goes on as before, and there is no replay of it. 2 had no `badges`: such a game counts
 * for no badge (D-111). 3 had no `times`: nobody learns how long the players took (D-116).
 */
const READABLE_VERSIONS: readonly number[] = [1, 2, 3, SAVE_FORMAT_VERSION];
/** Older unfinished games go when a new one is saved. */
export const MAX_UNFINISHED = 5;
/** Games against the computer are counted apart, so that they never push out a game with people. */
export const MAX_UNFINISHED_COMPUTER = 2;

const ms = z.number().int().min(0);

const savedGameSchema = z
  .strictObject({
    formatVersion: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(SAVE_FORMAT_VERSION),
    ]),
    rulesVersion: z.literal(RULES_VERSION),
    /** For a bug report only. */
    appVersion: z.string().max(32),
    gameId: secretIdSchema,
    /** Session id, seats with names, colours and player ids, and the rules. */
    lobby: lobbyStateSchema,
    tokens: z.partialRecord(seatIdSchema, secretIdSchema),
    state: gameStateSchema,
    stats: statsLogSchema,
    /** The moves so far, for the replay (D-096); seed and rules are in the state. A bad one costs only the replay. */
    log: z
      .strictObject({
        players: replaySetupSchema.shape.players,
        moves: z.array(moveSchema).max(MAX_MOVES),
      })
      .optional()
      .catch(undefined),
    /** What the badges need to know of the game so far. A bad one costs only the badges. */
    badges: badgeLogSchema.optional().catch(undefined),
    /** How long each player took so far. A bad one costs only that page of the summary. */
    times: timesLogSchema.optional().catch(undefined),
    /** Time played so far, pauses not counted. */
    playedMs: ms,
    /** What the player had left of their time; null without the turn timer. */
    turnLeftMs: ms.nullable(),
  })
  .refine((g) => g.state.winner === null, { error: 'the game is over' })
  .refine(
    (g) =>
      g.state.rulesVersion === g.rulesVersion &&
      g.lobby.seats.length === g.state.seatOrder.length &&
      g.lobby.seats.every(
        (s) =>
          isOccupied(s) &&
          g.state.seats[s.seat] !== undefined &&
          (s.isHost ? s.seat === g.lobby.hostSeat : g.tokens[s.seat] !== undefined),
      ),
    { error: 'seats and state do not belong together' },
  );
export type SavedGame = z.infer<typeof savedGameSchema>;

export type Slot = 'A' | 'B';
type Saves = AppStorage['saves'];

export const slotKey = (gameId: SecretId, slot: Slot): string => `${gameId}:${slot}`;
export const otherSlot = (slot: Slot): Slot => (slot === 'A' ? 'B' : 'A');

export function packSave(game: SavedGame, slot: Slot, savedAt: number): StoredSave {
  const payload = JSON.stringify(game);
  return {
    key: slotKey(game.gameId, slot),
    gameId: game.gameId,
    savedAt: Math.max(0, Math.round(savedAt)),
    stateVersion: game.state.stateVersion,
    payload,
    hash: hashState(payload),
  };
}

/** `old`: another version of the app wrote it. `damaged`: it is not what was written. */
export type SaveProblem = 'old' | 'damaged' | 'missing';
type Unpacked = { ok: true; game: SavedGame } | { ok: false; reason: SaveProblem };

const versionsSchema = z.object({ formatVersion: z.number(), rulesVersion: z.number() });

export function unpackSave(save: StoredSave): Unpacked {
  const damaged = { ok: false, reason: 'damaged' } as const;
  if (hashState(save.payload) !== save.hash) return damaged;
  let raw: unknown;
  try {
    raw = JSON.parse(save.payload);
  } catch {
    return damaged;
  }
  const versions = versionsSchema.safeParse(raw);
  if (!versions.success) return damaged;
  // Other rules would change what the players had agreed on in the middle of their game.
  if (
    !READABLE_VERSIONS.includes(versions.data.formatVersion) ||
    versions.data.rulesVersion !== RULES_VERSION
  )
    return { ok: false, reason: 'old' };
  const game = savedGameSchema.safeParse(raw);
  return game.success && game.data.gameId === save.gameId ? { ok: true, game: game.data } : damaged;
}

/** Newest first. The version counts every action of a game; the clock of a phone can be set back. */
const newestFirst = (a: StoredSave, b: StoredSave): number =>
  b.stateVersion - a.stateVersion || b.savedAt - a.savedAt;

export type LoadedSave =
  { ok: true; game: SavedGame; slot: Slot; savedAt: number } | { ok: false; reason: SaveProblem };

/** The newest slot that is intact. */
function bestOf(slots: readonly StoredSave[]): LoadedSave {
  let problem: SaveProblem = 'missing';
  for (const save of [...slots].sort(newestFirst)) {
    const r = unpackSave(save);
    if (r.ok)
      return {
        ...r,
        slot: save.key === slotKey(save.gameId, 'A') ? 'A' : 'B',
        savedAt: save.savedAt,
      };
    if (problem !== 'old') problem = r.reason;
  }
  return { ok: false, reason: problem };
}

const lastSaved = (slots: readonly StoredSave[]): number =>
  Math.max(...slots.map((s) => s.savedAt));

function byGame(all: readonly StoredSave[]): Map<SecretId, StoredSave[]> {
  const games = new Map<SecretId, StoredSave[]>();
  for (const save of all) games.set(save.gameId, [...(games.get(save.gameId) ?? []), save]);
  return games;
}

export async function loadSavedGame(saves: Saves, gameId: SecretId): Promise<LoadedSave> {
  const slots = await Promise.all([
    saves.get(slotKey(gameId, 'A')),
    saves.get(slotKey(gameId, 'B')),
  ]);
  return bestOf(slots.filter((s) => s !== null));
}

/** What a list shows of an unfinished game. */
export interface SavedGameInfo {
  gameId: SecretId;
  savedAt: number;
  /** Null when it can go on. */
  problem: SaveProblem | null;
  /** 0 during the opening. */
  turn: number;
  /** The host first. Points as this device's player may know them: hidden cards count only for themselves. */
  players: {
    name: string;
    colour: ColourId;
    paint: string;
    points: number;
    /** Set for the computer's seat. */
    computer?: BotLevel;
  }[];
}

/** The unfinished games on this device, last played first. */
export async function listSavedGames(saves: Saves): Promise<SavedGameInfo[]> {
  const list = [...byGame(await saves.all())].map(([gameId, slots]): SavedGameInfo => {
    const best = bestOf(slots);
    if (!best.ok)
      return { gameId, savedAt: lastSaved(slots), problem: best.reason, turn: 0, players: [] };
    const { state, lobby } = best.game;
    return {
      gameId,
      savedAt: best.savedAt,
      problem: null,
      turn: state.turn.turnNumber,
      players: lobby.seats.flatMap(({ seat, isHost, paint, isBot, playerId }) => {
        const s = state.seats[seat];
        if (s === undefined) return [];
        const points = isHost ? totalVp(state, s) : publicVp(state, s);
        const level = isBot === true ? computerLevel(playerId) : null;
        return [
          {
            name: s.name,
            colour: s.colour,
            paint: paintOf({ colour: s.colour, paint }),
            points,
            ...(level === null ? {} : { computer: level }),
          },
        ];
      }),
    };
  });
  return list.sort((a, b) => b.savedAt - a.savedAt);
}

/** Takes both slots of a game out and returns them, so that a slip of the finger can be undone. */
export async function removeSavedGame(saves: Saves, gameId: SecretId): Promise<StoredSave[]> {
  const slots = (await saves.all()).filter((s) => s.gameId === gameId);
  await saves.remove(slotKey(gameId, 'A'), slotKey(gameId, 'B'));
  return slots;
}

const seatsSchema = z.object({
  lobby: z.object({ seats: z.array(z.object({ isBot: z.boolean().optional() })) }),
});

/** Read without the other checks, so that a save of another version is counted with its kind too. */
function againstComputer(slots: readonly StoredSave[]): boolean {
  return slots.some((save) => {
    try {
      const read = seatsSchema.safeParse(JSON.parse(save.payload));
      return read.success && read.data.lobby.seats.some((s) => s.isBot === true);
    } catch {
      return false;
    }
  });
}

/** Keeps the game being played and the newest others of its kind: against the computer, or with people. */
export async function pruneSavedGames(saves: Saves, playing: SecretId): Promise<void> {
  const games = byGame(await saves.all());
  const computer = againstComputer(games.get(playing) ?? []);
  const others = [...games]
    .filter(([gameId, slots]) => gameId !== playing && againstComputer(slots) === computer)
    .sort(([, a], [, b]) => lastSaved(b) - lastSaved(a));
  const limit = computer ? MAX_UNFINISHED_COMPUTER : MAX_UNFINISHED;
  const old = others.slice(limit - 1).map(([gameId]) => gameId);
  if (old.length > 0)
    await saves.remove(...old.flatMap((id) => [slotKey(id, 'A'), slotKey(id, 'B')]));
}
