import {
  COLOUR_IDS,
  RULES_VERSION,
  SEAT_IDS,
  applyConfigPatch,
  gameConfigSchema,
  presetConfig,
  seedSchema,
  type ColourId,
  type ConfigIssue,
  type GameConfig,
  type SeatId,
  type SecretId,
  type SeedString,
} from '../../engine';
import { MAX_NAME_LENGTH } from '../constants';
import { isCompatible, type GoodbyeReason, type RejectCode } from '../messages';
import type { ShownBadge } from '../badge';
import { CLASSIC_PAINT, isPaintFree, nearestFreePaint, paintOf } from '../paint';
import { PROTOCOL_VERSION } from '../version';
import {
  LOBBY_SCHEMA_VERSION,
  isOccupied,
  lobbyStateSchema,
  type LobbySeat,
  type LobbyState,
} from './lobby-types';

/**
 * The host-authoritative lobby state machine. Specification: docs/04-networking/lobby-synchronisation.md
 * and docs/04-networking/session-and-identity.md.
 *
 * Everything here is pure: no clock, no randomness, no I/O. Secret values (the session id, seat
 * tokens, the game seed) are created by the session layer with a secure RNG and passed in.
 * Operations never mutate their input and never throw; a refused operation returns `{ ok: false }`
 * and leaves the lobby exactly as it was.
 */

/** The host's private view: the public lobby plus the seat tokens that must never be broadcast. */
export interface HostLobby {
  readonly lobby: LobbyState;
  readonly tokens: Readonly<Partial<Record<SeatId, SecretId>>>;
}

export type LobbyErrorCode =
  | RejectCode
  | 'NOT_OPEN'
  | 'NOT_HOST'
  | 'NOT_OWNER'
  | 'NO_SUCH_SEAT'
  | 'SEAT_NOT_OCCUPIED'
  | 'CANNOT_TARGET_HOST'
  | 'CANNOT_TARGET_BOT'
  | 'BAD_NAME'
  | 'COLOUR_TAKEN'
  | 'PLAYER_SEATED'
  | 'STALE_CONFIG'
  | 'INVALID_CONFIG'
  | 'SEATS_OCCUPIED'
  | 'NO_FREE_SEAT'
  | 'PAIRING_OPEN'
  | 'NO_PAIRING'
  | 'START_BLOCKED'
  | 'BAD_SEED';

export type StartBlocker =
  | { code: 'NOT_OPEN' }
  | { code: 'NEED_PLAYERS'; missing: number }
  | { code: 'PAIRING_OPEN' }
  | { code: 'SEAT_NOT_CONNECTED'; seat: SeatId }
  | { code: 'WAITING_READY'; seat: SeatId };

export interface LobbyError {
  code: LobbyErrorCode;
  issues?: ConfigIssue[];
  blockers?: StartBlocker[];
}

/** Things the session must do after an operation. */
export type LobbyEffect =
  | { kind: 'lobby_changed' }
  | { kind: 'goodbye'; seat: SeatId; reason: GoodbyeReason }
  | { kind: 'start_cancelled' };

export type LobbyResult<V = undefined> =
  | { ok: true; host: HostLobby; effects: LobbyEffect[]; value: V }
  | { ok: false; error: LobbyError };

/** What `start` hands to the session, which creates the game from it. */
export interface StartPlan {
  config: GameConfig;
  seed: SeedString;
  seatOrder: SeatId[];
}

const fail = (
  code: LobbyErrorCode,
  extra?: Omit<LobbyError, 'code'>,
): { ok: false; error: LobbyError } => ({
  ok: false,
  error: { code, ...extra },
});

function success<V>(host: HostLobby, effects: LobbyEffect[], value: V): LobbyResult<V>;
function success(host: HostLobby, effects: LobbyEffect[]): LobbyResult;
function success<V>(
  host: HostLobby,
  effects: LobbyEffect[],
  value?: V,
): LobbyResult<V | undefined> {
  return { ok: true, host, effects, value };
}

const CHANGED: LobbyEffect = { kind: 'lobby_changed' };

// ---------------------------------------------------------------------------------------------
// Names

const CONTROL_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/** 1 to 20 characters after trimming, no control characters. Returns null when invalid. */
export function normaliseName(raw: string): string | null {
  const name = raw.trim();
  const length = Array.from(name).length;
  if (length < 1 || length > MAX_NAME_LENGTH) return null;
  if (CONTROL_CHARS.test(name)) return null;
  return name;
}

/** Makes `name` unique among `taken` (case-insensitive) with a numeric suffix: "Sam", "Sam 2", "Sam 3". */
export function uniqueName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let i = 2; i < 100; i++) {
    const suffix = ` ${i}`;
    const room = MAX_NAME_LENGTH - suffix.length;
    const base = Array.from(name).slice(0, room).join('');
    const candidate = `${base}${suffix}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return name;
}

// ---------------------------------------------------------------------------------------------
// Helpers

const emptySeat = (seat: SeatId): LobbySeat => ({
  seat,
  name: '',
  colour: null,
  state: 'empty',
  ready: false,
  isHost: false,
});

function withSeat(host: HostLobby, seat: SeatId, patch: Partial<LobbySeat>): HostLobby {
  return {
    ...host,
    lobby: {
      ...host.lobby,
      seats: host.lobby.seats.map((s) => (s.seat === seat ? { ...s, ...patch } : s)),
    },
  };
}

function seatOf(lobby: LobbyState, seat: SeatId): LobbySeat | undefined {
  return lobby.seats.find((s) => s.seat === seat);
}

function withoutToken(tokens: HostLobby['tokens'], seat: SeatId): HostLobby['tokens'] {
  return Object.fromEntries(Object.entries(tokens).filter(([k]) => k !== seat));
}

function otherNames(lobby: LobbyState, except: SeatId): string[] {
  return lobby.seats.filter((s) => s.seat !== except && isOccupied(s)).map((s) => s.name);
}

function firstFreeColour(lobby: LobbyState): ColourId | null {
  const used = new Set(lobby.seats.map((s) => s.colour));
  return COLOUR_IDS.find((c) => !used.has(c)) ?? null;
}

/** The paints of everybody else who has a seat. */
function otherPaints(lobby: LobbyState, except: SeatId): string[] {
  return lobby.seats.flatMap(({ seat, colour, paint }) =>
    seat === except || colour === null ? [] : [paintOf({ colour, paint })],
  );
}

/** Puts an empty seat in its place: nothing of whoever sat there stays, their colour and player id included. */
function clearSeat(host: HostLobby, seat: SeatId): HostLobby {
  const seats = host.lobby.seats.map((s) => (s.seat === seat ? emptySeat(seat) : s));
  return { ...host, lobby: { ...host.lobby, seats } };
}

/** Frees a seat: empty, no token, not ready. */
function freeSeat(host: HostLobby, seat: SeatId): HostLobby {
  return {
    lobby: clearSeat(host, seat).lobby,
    tokens: withoutToken(host.tokens, seat),
  };
}

/** A departure during the `starting` step cancels the start (docs: lobby-synchronisation, "Starting the game"). */
function reopenIfStarting(host: HostLobby, effects: LobbyEffect[]): HostLobby {
  if (host.lobby.status !== 'starting') return host;
  effects.push({ kind: 'start_cancelled' });
  return { ...host, lobby: { ...host.lobby, status: 'open' } };
}

// ---------------------------------------------------------------------------------------------
// Creation

export interface CreateLobbyInput {
  sessionId: SecretId;
  hostName: string;
  hostPlayerId?: SecretId | undefined;
  /** The colour the host would like (D-090). */
  hostPaint?: string | undefined;
  /** The badges the host shows (D-111). */
  hostBadges?: ShownBadge[] | undefined;
  config?: GameConfig;
}

/** Creates a lobby with the host in seat s0. `config` defaults to the Standard preset. */
export function createLobby(input: CreateLobbyInput): LobbyResult {
  const name = normaliseName(input.hostName);
  if (name === null) return fail('BAD_NAME');
  const config = input.config ?? presetConfig('standard');
  const seats: LobbySeat[] = SEAT_IDS.slice(0, config.playerCount).map((seat) =>
    seat === 's0'
      ? {
          seat,
          name,
          colour: COLOUR_IDS[0],
          paint: input.hostPaint ?? CLASSIC_PAINT[COLOUR_IDS[0]],
          state: 'connected',
          ready: false,
          isHost: true,
          ...(input.hostPlayerId === undefined ? {} : { playerId: input.hostPlayerId }),
          ...(input.hostBadges === undefined ? {} : { badges: input.hostBadges }),
        }
      : emptySeat(seat),
  );
  const lobby: LobbyState = {
    schema: LOBBY_SCHEMA_VERSION,
    sessionId: input.sessionId,
    status: 'open',
    config,
    configVersion: 0,
    seats,
    hostSeat: 's0',
    pairing: { open: false },
  };
  const checked = lobbyStateSchema.safeParse(lobby);
  if (!checked.success) return fail('INVALID_CONFIG');
  return success({ lobby: checked.data, tokens: {} }, []);
}

// ---------------------------------------------------------------------------------------------
// The computer opponent (ADR-012)

export interface BotSeatInput {
  name: string;
  playerId: SecretId;
  /** Nobody uses it; a saved game needs one for every seat but the host's. */
  seatToken: SecretId;
  /** The colour it would like (D-105). Without one it takes that of its shape. */
  paint?: string;
}

/** Seats a computer player in the first empty seat. It is there, and ready, at once. */
export function addBot(host: HostLobby, actor: SeatId, input: BotSeatInput): LobbyResult<SeatId> {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  const seat = lobby.seats.find((s) => s.state === 'empty')?.seat;
  const colour = firstFreeColour(lobby);
  if (seat === undefined || colour === null) return fail('NO_FREE_SEAT');
  const name = normaliseName(input.name);
  if (name === null) return fail('BAD_NAME');
  const next = withSeat(host, seat, {
    name: uniqueName(name, otherNames(lobby, seat)),
    colour,
    paint: nearestFreePaint(input.paint ?? CLASSIC_PAINT[colour], otherPaints(lobby, seat)),
    state: 'connected',
    ready: true,
    isBot: true,
    playerId: input.playerId,
  });
  return success({ ...next, tokens: { ...host.tokens, [seat]: input.seatToken } }, [CHANGED], seat);
}

/**
 * Puts another opponent in the computer's seat: name, player id and colour change together. It keeps the seat, the
 * shape and the token. A colour too near a person's gives way to the nearest free one.
 */
export function setBot(
  host: HostLobby,
  actor: SeatId,
  input: Omit<BotSeatInput, 'seatToken'>,
): LobbyResult {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  const bot = lobby.seats.find((s) => s.isBot === true);
  if (bot === undefined || bot.colour === null) return fail('NO_SUCH_SEAT');
  const name = normaliseName(input.name);
  if (name === null) return fail('BAD_NAME');
  const paint = input.paint ?? CLASSIC_PAINT[bot.colour];
  return success(
    withSeat(host, bot.seat, {
      name: uniqueName(name, otherNames(lobby, bot.seat)),
      paint: nearestFreePaint(paint, otherPaints(lobby, bot.seat)),
      playerId: input.playerId,
    }),
    [CHANGED],
  );
}

// ---------------------------------------------------------------------------------------------
// Pairing and joining

/** Host opens a pairing for one seat. At most one pairing at a time; the seat becomes `reserved`. */
export function openPairing(
  host: HostLobby,
  actor: SeatId,
  seatHint?: SeatId,
): LobbyResult<SeatId> {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  if (lobby.pairing.open) return fail('PAIRING_OPEN');
  const target =
    seatHint === undefined
      ? lobby.seats.find((s) => s.state === 'empty')
      : lobby.seats.find((s) => s.seat === seatHint);
  if (target === undefined) return fail(seatHint === undefined ? 'NO_FREE_SEAT' : 'NO_SUCH_SEAT');
  if (target.state !== 'empty') return fail('SEAT_TAKEN');
  const next = withSeat(host, target.seat, { state: 'reserved' });
  return success(
    { ...next, lobby: { ...next.lobby, pairing: { open: true, seatHint: target.seat } } },
    [CHANGED],
    target.seat,
  );
}

/** Closes the open pairing (cancelled or expired). The reserved seat becomes empty again. */
export function closePairing(host: HostLobby): LobbyResult {
  const { lobby } = host;
  if (!lobby.pairing.open) return success(host, []);
  const hint = lobby.pairing.seatHint;
  const base = hint === undefined ? host : clearSeat(host, hint);
  return success({ ...base, lobby: { ...base.lobby, pairing: { open: false } } }, [CHANGED]);
}

export interface HelloInput {
  appVersion: string;
  rulesVersion: number;
  protocolVersion: number;
  name: string;
  sessionId?: SecretId | undefined;
  playerId?: SecretId | undefined;
  paint?: string | undefined;
  badges?: ShownBadge[] | undefined;
}

/**
 * A client's HELLO arrives on the channel of the open pairing. Checks, in order: lobby state,
 * protocol version, rules version, session id, then that a pairing is open, then the name.
 * On success the reserved seat is bound to the client and `seatToken` (made by the session) is stored.
 * A `seatToken` in HELLO is ignored in the lobby: a departing client frees its seat, so a returning
 * one simply joins afresh (docs/04-networking/session-and-identity.md, "Seat lifecycle").
 */
export function join(host: HostLobby, hello: HelloInput, seatToken: SecretId): LobbyResult<SeatId> {
  const { lobby } = host;
  if (lobby.status === 'started') return fail('GAME_IN_PROGRESS');
  if (lobby.status === 'starting') return fail('HOST_BUSY');
  if (!isCompatible(PROTOCOL_VERSION, hello.protocolVersion)) return fail('VERSION_MISMATCH');
  if (hello.rulesVersion !== RULES_VERSION) return fail('RULES_MISMATCH');
  if (hello.sessionId !== undefined && hello.sessionId !== lobby.sessionId)
    return fail('SESSION_MISMATCH');
  const seat = lobby.pairing.seatHint;
  if (!lobby.pairing.open || seat === undefined) {
    return fail(lobby.seats.some((s) => s.state === 'empty') ? 'HOST_BUSY' : 'SESSION_FULL');
  }
  if (seatOf(lobby, seat)?.state !== 'reserved') return fail('SEAT_TAKEN');
  const name = normaliseName(hello.name);
  if (name === null) return fail('MALFORMED');
  const colour = firstFreeColour(lobby);
  if (colour === null) return fail('SESSION_FULL');
  // Two windows of one browser share an id; the second one plays as a guest.
  const id = hello.playerId;
  const known = id !== undefined && !lobby.seats.some((s) => s.playerId === id);
  const bound = withSeat(host, seat, {
    ...(known ? { playerId: id } : {}),
    ...(hello.badges === undefined ? {} : { badges: hello.badges }),
    name: uniqueName(name, otherNames(lobby, seat)),
    colour,
    paint: nearestFreePaint(hello.paint ?? CLASSIC_PAINT[colour], otherPaints(lobby, seat)),
    state: 'connected',
    ready: false,
  });
  return success(
    {
      lobby: { ...bound.lobby, pairing: { open: false } },
      tokens: { ...host.tokens, [seat]: seatToken },
    },
    [CHANGED],
    seat,
  );
}

// ---------------------------------------------------------------------------------------------
// Profile, ready, presence

export interface ProfilePatch {
  name?: string | undefined;
  paint?: string | undefined;
  badges?: ShownBadge[] | undefined;
}

/**
 * Changes a seat's name, paint or badges. The seat's owner may change their own; the host may change any name and
 * paint, but not what badges somebody shows.
 * The host validates length and uniqueness; the paint must not be too similar to another
 * player's (D-090). Choices are judged one after the other, so whoever comes first keeps theirs.
 */
export function setProfile(
  host: HostLobby,
  actor: SeatId,
  target: SeatId,
  patch: ProfilePatch,
): LobbyResult {
  const { lobby } = host;
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  const seat = seatOf(lobby, target);
  if (seat === undefined) return fail('NO_SUCH_SEAT');
  if (actor !== target && (actor !== lobby.hostSeat || patch.badges !== undefined))
    return fail('NOT_OWNER');
  if (!isOccupied(seat)) return fail('SEAT_NOT_OCCUPIED');
  // The computer's name and colour follow from which opponent it is.
  if (seat.isBot === true) return fail('CANNOT_TARGET_BOT');
  const changes: Partial<LobbySeat> = {};
  if (patch.name !== undefined) {
    const name = normaliseName(patch.name);
    if (name === null) return fail('BAD_NAME');
    changes.name = uniqueName(name, otherNames(lobby, target));
  }
  // A computer player gives way: a person may take its colour, and it moves to another.
  let givesWay: LobbySeat | undefined;
  if (patch.paint !== undefined && patch.paint !== seat.paint) {
    const bot = lobby.seats.find((s) => s.isBot === true && s.seat !== target);
    const others = otherPaints({ ...lobby, seats: lobby.seats.filter((s) => s !== bot) }, target);
    if (!isPaintFree(patch.paint, others)) return fail('COLOUR_TAKEN');
    changes.paint = patch.paint;
    givesWay = bot;
  }
  if (patch.badges !== undefined) changes.badges = patch.badges;
  if (Object.keys(changes).length === 0) return success(host, []);
  let next = withSeat(host, target, changes);
  if (givesWay !== undefined && givesWay.colour !== null) {
    const paint = paintOf({ colour: givesWay.colour, paint: givesWay.paint });
    if (!isPaintFree(paint, otherPaints(next.lobby, givesWay.seat)))
      next = withSeat(next, givesWay.seat, {
        paint: nearestFreePaint(paint, otherPaints(next.lobby, givesWay.seat)),
      });
  }
  return success(next, [CHANGED]);
}

/** The host says who sits there: a player from earlier games whose phone has lost its id (D-083). */
export function linkPlayer(
  host: HostLobby,
  actor: SeatId,
  target: SeatId,
  playerId: SecretId,
): LobbyResult {
  const { lobby } = host;
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  const seat = seatOf(lobby, target);
  if (seat === undefined) return fail('NO_SUCH_SEAT');
  if (seat.isHost) return fail('CANNOT_TARGET_HOST');
  if (seat.isBot === true) return fail('CANNOT_TARGET_BOT');
  if (!isOccupied(seat)) return fail('SEAT_NOT_OCCUPIED');
  if (seat.playerId === playerId) return success(host, []);
  if (lobby.seats.some((s) => s.playerId === playerId)) return fail('PLAYER_SEATED');
  return success(withSeat(host, target, { playerId }), [CHANGED]);
}

/**
 * A seat sets its own ready flag. `ready: true` must carry the current `configVersion`, so a request
 * sent before a config change cannot ready a player for rules they have not seen. Unready is always allowed.
 */
export function setReady(
  host: HostLobby,
  seat: SeatId,
  ready: boolean,
  configVersion: number,
): LobbyResult {
  const { lobby } = host;
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  const s = seatOf(lobby, seat);
  if (s === undefined) return fail('NO_SUCH_SEAT');
  if (!isOccupied(s)) return fail('SEAT_NOT_OCCUPIED');
  if (ready && configVersion !== lobby.configVersion) return fail('STALE_CONFIG');
  if (s.ready === ready) return success(host, []);
  return success(withSeat(host, seat, { ready }), [CHANGED]);
}

/** Heartbeat result for a joined seat: `connected` or `unstable`, with the round-trip time for display. */
export function setPresence(
  host: HostLobby,
  seat: SeatId,
  state: 'connected' | 'unstable',
  latencyMs?: number,
): LobbyResult {
  const s = seatOf(host.lobby, seat);
  if (s === undefined) return fail('NO_SUCH_SEAT');
  if (!isOccupied(s)) return fail('SEAT_NOT_OCCUPIED');
  const changes: Partial<LobbySeat> = { state };
  if (latencyMs !== undefined)
    changes.latencyMs = Math.max(0, Math.min(60_000, Math.round(latencyMs)));
  return success(withSeat(host, seat, changes), [CHANGED]);
}

// ---------------------------------------------------------------------------------------------
// Config

/**
 * Host-only config edit. The patch is merged and validated by the engine; the player count may not
 * drop below an occupied or reserved seat; every ready flag is cleared and `configVersion` is bumped.
 * An edit that changes nothing is accepted without side effects.
 */
export function updateConfig(host: HostLobby, actor: SeatId, patch: unknown): LobbyResult {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  const merged = applyConfigPatch(lobby.config, patch);
  if (!merged.ok) return fail('INVALID_CONFIG', { issues: merged.issues });
  const config = merged.config;
  if (JSON.stringify(config) === JSON.stringify(lobby.config)) return success(host, []);
  const dropped = lobby.seats.slice(config.playerCount);
  if (dropped.some((s) => s.state !== 'empty')) return fail('SEATS_OCCUPIED');
  const seats = SEAT_IDS.slice(0, config.playerCount).map(
    (id) => lobby.seats.find((s) => s.seat === id) ?? emptySeat(id),
  );
  return success(
    {
      ...host,
      lobby: {
        ...lobby,
        config,
        configVersion: lobby.configVersion + 1,
        // Nobody could tick Ready for a computer player, so it stays ready.
        seats: seats.map((s) => ({ ...s, ready: s.isBot === true })),
      },
    },
    [CHANGED],
  );
}

// ---------------------------------------------------------------------------------------------
// Leaving

/** Host removes a joined seat. The seat is freed and its token is forgotten. */
export function kick(host: HostLobby, actor: SeatId, target: SeatId): LobbyResult {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  if (lobby.status !== 'open') return fail('NOT_OPEN');
  const seat = seatOf(lobby, target);
  if (seat === undefined) return fail('NO_SUCH_SEAT');
  if (target === lobby.hostSeat) return fail('CANNOT_TARGET_HOST');
  if (!isOccupied(seat)) return fail('SEAT_NOT_OCCUPIED');
  if (seat.isBot === true) return fail('CANNOT_TARGET_BOT');
  return success(freeSeat(host, target), [
    { kind: 'goodbye', seat: target, reason: 'kicked' },
    CHANGED,
  ]);
}

/**
 * A client leaves (GOODBYE) or its connection is lost. In the lobby the seat is freed at once.
 * A departure while `starting` cancels the start. The host cannot leave this way: it closes the lobby.
 */
export function leave(host: HostLobby, seat: SeatId): LobbyResult {
  const { lobby } = host;
  const s = seatOf(lobby, seat);
  if (s === undefined) return fail('NO_SUCH_SEAT');
  if (seat === lobby.hostSeat) return fail('CANNOT_TARGET_HOST');
  if (lobby.status === 'started') return fail('NOT_OPEN');
  if (!isOccupied(s)) return fail('SEAT_NOT_OCCUPIED');
  const effects: LobbyEffect[] = [];
  const freed = reopenIfStarting(freeSeat(host, seat), effects);
  effects.push(CHANGED);
  return success(freed, effects);
}

/** Host closes the lobby: every joined client is told `host_closed`. The session then discards the lobby. */
export function closeLobby(host: HostLobby, actor: SeatId): LobbyResult {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  const effects: LobbyEffect[] = lobby.seats
    .filter((s) => isOccupied(s) && !s.isHost)
    .map((s) => ({ kind: 'goodbye', seat: s.seat, reason: 'host_closed' }));
  return success(host, effects);
}

// ---------------------------------------------------------------------------------------------
// Starting

/** Why Start is disabled, in the order the UI should show them. Empty means the host may start. */
export function startBlockers(host: HostLobby): StartBlocker[] {
  const { lobby } = host;
  if (lobby.status !== 'open') return [{ code: 'NOT_OPEN' }];
  const blockers: StartBlocker[] = [];
  const joined = lobby.seats.filter(isOccupied).length;
  if (joined < lobby.config.playerCount) {
    blockers.push({ code: 'NEED_PLAYERS', missing: lobby.config.playerCount - joined });
  }
  if (lobby.pairing.open) blockers.push({ code: 'PAIRING_OPEN' });
  for (const s of lobby.seats) {
    if (isOccupied(s) && s.state !== 'connected')
      blockers.push({ code: 'SEAT_NOT_CONNECTED', seat: s.seat });
  }
  // Against the computer the host need not tick Ready: pressing Start says as much.
  const alone = lobby.seats.some((s) => s.isBot === true);
  for (const s of lobby.seats) {
    if (isOccupied(s) && !s.ready && !(alone && s.isHost))
      blockers.push({ code: 'WAITING_READY', seat: s.seat });
  }
  return blockers;
}

/**
 * Host starts the game: every precondition must hold. The lobby moves to `starting` and the session
 * creates the game from the returned plan (the seed comes from a secure RNG), sends START_GAME and
 * STATE, then calls `confirmStarted`. If a client drops meanwhile, `leave` reopens the lobby.
 */
export function start(host: HostLobby, actor: SeatId, seed: string): LobbyResult<StartPlan> {
  const { lobby } = host;
  if (actor !== lobby.hostSeat) return fail('NOT_HOST');
  const blockers = startBlockers(host);
  if (blockers.length > 0) return fail('START_BLOCKED', { blockers });
  const parsedSeed = seedSchema.safeParse(seed);
  if (!parsedSeed.success) return fail('BAD_SEED');
  const config = gameConfigSchema.safeParse(lobby.config);
  if (!config.success) return fail('INVALID_CONFIG');
  const plan: StartPlan = {
    config: config.data,
    seed: parsedSeed.data,
    seatOrder: lobby.seats.map((s) => s.seat),
  };
  return success({ ...host, lobby: { ...lobby, status: 'starting' } }, [CHANGED], plan);
}

/** The game exists and START_GAME was sent. */
export function confirmStarted(host: HostLobby): LobbyResult {
  if (host.lobby.status !== 'starting') return fail('NOT_OPEN');
  return success({ ...host, lobby: { ...host.lobby, status: 'started' } }, [CHANGED]);
}

/** The host could not start (for example the game failed to create): back to `open`. */
export function cancelStart(host: HostLobby): LobbyResult {
  if (host.lobby.status !== 'starting') return success(host, []);
  return success({ ...host, lobby: { ...host.lobby, status: 'open' } }, [
    { kind: 'start_cancelled' },
    CHANGED,
  ]);
}
