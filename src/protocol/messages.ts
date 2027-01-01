import { z } from 'zod';
import {
  actionSchema,
  eventSchema,
  gameConfigSchema,
  gameDynSchema,
  gameRecordSchema,
  gameStatsSchema,
  gameViewSchema,
  hexIdSchema,
  liveStatsSchema,
  moveSchema,
  paintSchema,
  rejectReasonSchema,
  replaySetupSchema,
  secretIdSchema,
  seatIdSchema,
  seedSchema,
} from '../engine';
import {
  HISTORY_IDS_PER_MESSAGE,
  HISTORY_RECORDS_PER_MESSAGE,
  MAX_APP_VERSION_LENGTH,
  MAX_DETAIL_LENGTH,
  MAX_MESSAGE_BYTES,
  MAX_NAME_LENGTH,
  REPLAYS_PER_CONNECTION,
  REPLAY_MAX_PARTS,
  REPLAY_MOVES_PER_PART,
} from './constants';
import { shownBadgeSchema, shownBadgesSchema } from './badge';
import { emoteSchema } from './emote';
import { turnTimesSchema } from './turn-times';
import { lobbyStateSchema } from './lobby/lobby-types';
import { err, ok, type Result } from './result';
import { utf8ByteLength } from './utf8';
import { PROTOCOL_VERSION } from './version';

/**
 * The wire protocol: a JSON envelope `{ v, t, n, d }` and one Zod schema per message type.
 * Specification: docs/04-networking/message-protocol.md.
 *
 * Game payloads (`view`, `dyn`, `events`, `action`, `snapshot`) use the engine's own schemas (ADR-010).
 */

/** Why the host refuses an ACTION before the engine sees it. */
export const GAME_REJECT_CODES = ['GAME_PAUSED', 'NOT_PLAYING'] as const;
export type GameRejectCode = (typeof GAME_REJECT_CODES)[number];

export const REJECT_CODES = [
  'VERSION_MISMATCH',
  'RULES_MISMATCH',
  'SESSION_MISMATCH',
  'SESSION_FULL',
  'GAME_IN_PROGRESS',
  'BAD_TOKEN',
  'SEAT_TAKEN',
  'HOST_BUSY',
  'MALFORMED',
] as const;
export const rejectCodeSchema = z.enum(REJECT_CODES);
export type RejectCode = z.infer<typeof rejectCodeSchema>;

export const GOODBYE_REASONS = ['leave', 'kicked', 'host_closed', 'shutdown', 'replaced'] as const;
export const goodbyeReasonSchema = z.enum(GOODBYE_REASONS);
export type GoodbyeReason = z.infer<typeof goodbyeReasonSchema>;

/** Why the host refused a lobby request from a connected client (sent next to a fresh LOBBY_UPDATE). */
export const LOBBY_REJECT_CODES = [
  'NOT_OPEN',
  'NOT_ALLOWED',
  'BAD_NAME',
  'COLOUR_TAKEN',
  'STALE_CONFIG',
  'NOT_IN_LOBBY',
] as const;
export const lobbyRejectCodeSchema = z.enum(LOBBY_REJECT_CODES);
export type LobbyRejectCode = z.infer<typeof lobbyRejectCodeSchema>;

const nameSchema = z.string().max(MAX_NAME_LENGTH * 4);
const versionInt = z.number().int().min(0).max(1_000_000);
const unixMs = z.number();

const data = {
  HELLO: z.strictObject({
    appVersion: z.string().min(1).max(MAX_APP_VERSION_LENGTH),
    rulesVersion: versionInt,
    protocolVersion: versionInt,
    name: nameSchema,
    sessionId: secretIdSchema.optional(),
    seatToken: secretIdSchema.optional(),
    /** The player's own id, the same in every game. It names a player for the leaderboard; it proves nothing. */
    playerId: secretIdSchema.optional(),
    /** The colour this player would like; the host gives the nearest free one (D-090). */
    paint: paintSchema.optional(),
    /** The badges to show beside the name (D-111). */
    badges: shownBadgesSchema.optional(),
  }),
  WELCOME: z
    .strictObject({
      sessionId: secretIdSchema,
      seat: seatIdSchema,
      seatToken: secretIdSchema,
      lobby: lobbyStateSchema.optional(),
      /** Present instead of `lobby` when a game is running (rejoin): the seat's own full view. */
      snapshot: gameViewSchema.optional(),
    })
    .refine((d) => (d.lobby === undefined) !== (d.snapshot === undefined), {
      error: 'exactly one of lobby and snapshot',
    }),
  REJECT: z.strictObject({
    reason: rejectCodeSchema,
    detail: z.string().max(MAX_DETAIL_LENGTH).optional(),
  }),
  LOBBY_UPDATE: z.strictObject({ lobby: lobbyStateSchema }),
  LOBBY_REJECT: z.strictObject({
    request: z.enum(['SET_PROFILE', 'SET_READY']),
    code: lobbyRejectCodeSchema,
  }),
  SET_PROFILE: z
    .strictObject({
      name: nameSchema.optional(),
      paint: paintSchema.optional(),
      badges: shownBadgesSchema.optional(),
    })
    .refine((d) => d.name !== undefined || d.paint !== undefined || d.badges !== undefined, {
      error: 'name, paint or badges',
    }),
  SET_READY: z.strictObject({ ready: z.boolean(), configVersion: z.number().int().min(0) }),
  START_GAME: z.strictObject({
    config: gameConfigSchema,
    /** Left out of a game with fog (D-129): the whole island can be worked out from it. */
    seed: seedSchema.optional(),
    /** The seats taking part, in lobby order. The turn order is derived from `config.seatOrderMode` and the seed. */
    seatOrder: z.array(seatIdSchema).min(2).max(4),
  }),
  GOODBYE: z.strictObject({ reason: goodbyeReasonSchema }),

  STATE: z.strictObject({
    version: z.number().int().min(0),
    view: gameViewSchema,
    eventsSince: z.array(eventSchema).optional(),
  }),
  STATE_UPDATE: z.strictObject({
    version: z.number().int().min(0),
    dyn: gameDynSchema,
    events: z.array(eventSchema),
    viewHash: z.string().min(1).max(128),
  }),
  ACTION: z.strictObject({
    actionId: z.uuid(),
    baseVersion: z.number().int().min(0),
    action: actionSchema,
  }),
  ACTION_ACK: z.strictObject({ actionId: z.uuid(), version: z.number().int().min(0) }),
  ACTION_REJECT: z.strictObject({
    actionId: z.uuid(),
    /** An engine reason, or a session-level one. */
    reason: z.union([rejectReasonSchema, z.enum(GAME_REJECT_CODES)]),
    version: z.number().int().min(0),
  }),
  RESYNC_REQUEST: z.strictObject({ haveVersion: z.number().int().min(0) }),
  PAUSE: z.strictObject({
    reason: z.string().min(1).max(64),
    seats: z.array(seatIdSchema).max(4).optional(),
  }),
  RESUME: z.strictObject({
    reason: z.string().min(1).max(64),
    seats: z.array(seatIdSchema).max(4).optional(),
  }),
  /** The totals everybody could have counted, while the game runs (D-110). Sent after the state they belong to. */
  GAME_STATS: liveStatsSchema,
  /** Once, after somebody has won (and again on a resync after that): it names cards kept in hand. */
  GAME_SUMMARY: z.strictObject({
    stats: gameStatsSchema,
    /** From the first placement to the win, on the host's clock. */
    durationMs: z.number().int().min(0),
    /** How long each player took (D-116). Null for a game begun before that was counted. */
    times: turnTimesSchema.nullable(),
    /** What every phone keeps of this game. */
    record: gameRecordSchema,
  }),
  /**
   * Finished games this phone has, by id, so that the other side can send what is missing. Long lists come in parts;
   * `last` ends one.
   */
  HISTORY_HAVE: z.strictObject({
    ids: z.array(secretIdSchema).max(HISTORY_IDS_PER_MESSAGE),
    last: z.boolean(),
    /** With the last part: the newest of these games whose replay this phone would like to have (D-096). */
    wants: z.array(secretIdSchema).max(REPLAYS_PER_CONNECTION).optional(),
  }),
  /** Finished games the other side did not have. */
  HISTORY_RECORDS: z.strictObject({
    records: z.array(gameRecordSchema).min(1).max(HISTORY_RECORDS_PER_MESSAGE),
  }),
  /**
   * The moves of a finished game, from which the receiver makes its own replay (D-096). They tell everything that was
   * hidden, so they are only ever sent about a game that somebody has won. Long games come in parts, in order.
   */
  REPLAY: z
    .strictObject({
      gameId: secretIdSchema,
      rulesVersion: versionInt,
      part: z.number().int().min(0),
      parts: z.number().int().min(1).max(REPLAY_MAX_PARTS),
      /** With the first part only. */
      setup: replaySetupSchema.optional(),
      moves: z.array(moveSchema).min(1).max(REPLAY_MOVES_PER_PART),
    })
    .refine((d) => d.part < d.parts && (d.part === 0) === (d.setup !== undefined), {
      error: 'part out of range, or setup in the wrong part',
    }),
  /** This player has just earned a badge worth telling everybody about: after the end, once per player (D-111). */
  BADGE_EARNED: z.strictObject({ badge: shownBadgeSchema }),
  /** Somebody else has. */
  BADGE_NEWS: z.strictObject({ seat: seatIdSchema, badge: shownBadgeSchema }),
  /** Shows the others an emote or a badge for a moment, during the game or after it (D-117). */
  EMOTE: z.strictObject({ emote: emoteSchema }),
  /** Passes it on to everybody but the player it is from. */
  EMOTE_NEWS: z.strictObject({ seat: seatIdSchema, emote: emoteSchema }),
  /** The player who has to move the robber tries a tile before putting it down; null: none any more (D-130). */
  ROBBER_HOVER: z.strictObject({ hex: hexIdSchema.nullable() }),
  /** Passes that on to everybody else. Only to look at: the robber moves with the action. */
  ROBBER_HOVER_NEWS: z.strictObject({ seat: seatIdSchema, hex: hexIdSchema.nullable() }),
  /** The turn timer has started, changed or stopped (D-077). Times are durations: the phones' clocks differ. */
  CLOCK: z.strictObject({
    /** Null when no time is running. */
    leftMs: z.number().int().min(0).nullable(),
    totalMs: z.number().int().min(0),
  }),
  PRESENCE: z.strictObject({
    seats: z.partialRecord(seatIdSchema, z.enum(['online', 'unstable', 'offline'])),
  }),

  PING: z.strictObject({ t: unixMs }),
  PONG: z.strictObject({ t: unixMs, echo: unixMs }),
  ERROR: z.strictObject({
    code: z.string().min(1).max(64),
    message: z.string().max(MAX_DETAIL_LENGTH).optional(),
  }),
} as const;

export type MessageType = keyof typeof data;
export const MESSAGE_TYPES = Object.keys(data) as MessageType[];

/** Who may send each type: C = client to host, H = host to client. */
const DIRECTION: Record<MessageType, 'C' | 'H' | 'CH'> = {
  HELLO: 'C',
  WELCOME: 'H',
  REJECT: 'H',
  LOBBY_UPDATE: 'H',
  LOBBY_REJECT: 'H',
  SET_PROFILE: 'C',
  SET_READY: 'C',
  START_GAME: 'H',
  GOODBYE: 'CH',
  STATE: 'H',
  STATE_UPDATE: 'H',
  ACTION: 'C',
  ACTION_ACK: 'H',
  ACTION_REJECT: 'H',
  RESYNC_REQUEST: 'C',
  PAUSE: 'H',
  RESUME: 'H',
  GAME_STATS: 'H',
  GAME_SUMMARY: 'H',
  HISTORY_HAVE: 'CH',
  HISTORY_RECORDS: 'CH',
  REPLAY: 'CH',
  BADGE_EARNED: 'C',
  BADGE_NEWS: 'H',
  EMOTE: 'C',
  EMOTE_NEWS: 'H',
  ROBBER_HOVER: 'C',
  ROBBER_HOVER_NEWS: 'H',
  CLOCK: 'H',
  PRESENCE: 'H',
  PING: 'CH',
  PONG: 'CH',
  ERROR: 'CH',
};

type DataOf<T extends MessageType> = z.infer<(typeof data)[T]>;
/** A message without its envelope: what a session produces and consumes. */
export type MessageBody = { [T in MessageType]: { t: T; d: DataOf<T> } }[MessageType];
export type BodyOf<T extends MessageType> = Extract<MessageBody, { t: T }>;
/** A message on the wire. `n` is the sender's per-connection sequence number, starting at 1. */
export type Message = MessageBody & { v: number; n: number };

export type DecodeError =
  | { kind: 'too_large'; bytes: number }
  | { kind: 'invalid_json' }
  | { kind: 'bad_envelope' }
  | { kind: 'unsupported_version'; version: number }
  | { kind: 'unknown_type'; t: string }
  | { kind: 'wrong_direction'; t: MessageType }
  | { kind: 'bad_data'; t: MessageType; issues: string[] };

export type EncodeError =
  { kind: 'too_large'; bytes: number } | { kind: 'bad_data'; issues: string[] };

const envelopeSchema = z.strictObject({
  v: z.number().int(),
  t: z.string().min(1).max(32),
  n: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  d: z.record(z.string(), z.unknown()),
});

/** The only place version logic lives. Wire compatibility needs the same protocol version. */
export function isCompatible(local: number, remote: number): boolean {
  return local === remote;
}

/** Wraps a body in the envelope. */
export function envelope(body: MessageBody, n: number): Message {
  return { v: PROTOCOL_VERSION, n, ...body };
}

function isMessageType(t: string): t is MessageType {
  return Object.prototype.hasOwnProperty.call(data, t);
}

function issueList(error: z.ZodError): string[] {
  return error.issues.slice(0, 8).map((i) => `${i.path.join('.')}: ${i.message}`);
}

/** Serialises a message after checking it against its schema and the size limit. Never throws. */
export function encode(message: Message): Result<string, EncodeError> {
  const schema: z.ZodType = data[message.t];
  const checked = schema.safeParse(message.d);
  if (!checked.success) return err({ kind: 'bad_data', issues: issueList(checked.error) });
  const text = JSON.stringify({ v: message.v, t: message.t, n: message.n, d: message.d });
  const bytes = utf8ByteLength(text);
  if (bytes > MAX_MESSAGE_BYTES) return err({ kind: 'too_large', bytes });
  return ok(text);
}

/**
 * Parses and validates incoming text. Never throws. Order: size, JSON, envelope, version, type,
 * direction, type-specific data. `from` is who SENT it: a host decodes with `'client'`.
 * Unknown types are returned as `unknown_type` so the caller can log and ignore them.
 */
export function decode(text: string, from: 'client' | 'host'): Result<Message, DecodeError> {
  const bytes = utf8ByteLength(text);
  if (bytes > MAX_MESSAGE_BYTES) return err({ kind: 'too_large', bytes });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return err({ kind: 'invalid_json' });
  }
  const env = envelopeSchema.safeParse(json);
  if (!env.success) return err({ kind: 'bad_envelope' });
  const { v, t, n, d } = env.data;
  if (!isCompatible(PROTOCOL_VERSION, v)) return err({ kind: 'unsupported_version', version: v });
  if (!isMessageType(t)) return err({ kind: 'unknown_type', t });
  const allowed = DIRECTION[t];
  if (!allowed.includes(from === 'client' ? 'C' : 'H')) return err({ kind: 'wrong_direction', t });
  const schema: z.ZodType = data[t];
  const parsed = schema.safeParse(d);
  if (!parsed.success) return err({ kind: 'bad_data', t, issues: issueList(parsed.error) });
  // The union is checked by the schema table above; the cast only restores the correlated type.
  return ok({ v, n, t, d: parsed.data } as Message);
}
